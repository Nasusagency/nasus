import assert from "node:assert/strict";
import { test } from "node:test";
import { CLUB } from "@/lib/academia/club";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { jugar, verJunta, type Junta } from "@/lib/academia/junta";
import { FACTORES, medir, type Dato } from "@/lib/academia/medir";
import { CAMBIOS, FUE, PORQUES, esCambio, esFue, esPorque, porquesDe, type Porque } from "@/lib/academia/porque";
import { basica, resultado } from "@/lib/academia/resultado";
import { abrirDia, actuar, cerrarDia, entrar, liberar, nuevaSemana, vista, type Accion, type Semana } from "@/lib/academia/semana";
import { T0, arranca, grupo, semana } from "./academia-robots";

const votar = (id: string, votos: [number, unknown][], de?: Junta) => { const g = grupo(id, votos.length); let j: Junta = de ?? { ...arranca(id, g), etapa: "voto", cartas: {} }; const ev: Junta["ev"] = []; g.forEach((p, i) => { j = jugar(j, p, { a: "vota", o: votos[i][0], porque: votos[i][1] as Porque }, T0).j; ev.push(...(j.ev ?? [])); j = { ...j, ev: undefined }; }); return { j, g, ev }; };

test("al votar se dice qué pesó más: se ve cuando ya votaron todos, y así discuten de razones y no de letras", () => {
  const { j, g, ev } = votar("una-cosa", [[0, "dinero"], [1, "aqui"], [2, "corazonada"]]);
  assert.deepEqual(ev!.filter((x) => x.tipo === "voto").map((x) => x.dato.porque), ["dinero", "aqui", "corazonada"]);
  assert.equal(verJunta(j, g[0], T0, null).voto!.mostrar![g[1]]!.porque, "aqui");
  // Antes de que voten todos nadie ve la razón de nadie.
  let a: Junta = { ...arranca("una-cosa", g), etapa: "voto", cartas: {} }; a = jugar(a, g[0], { a: "vota", o: 1, porque: "gente" }, T0).j; const v = verJunta(a, g[1], T0, null).voto!; assert.equal(v.mostrar, null); assert.ok(!JSON.stringify(v).includes("gente")); assert.equal(verJunta(a, g[0], T0, null).voto!.mio!.porque, "gente");
  // Si coinciden a la primera, también se ven: el mismo voto con distintas razones.
  const b = votar("una-cosa", [[1, "seguro"], [1, "sabia"], [1, "aqui"]]).j; assert.equal(b.etapa, "duele"); assert.deepEqual(Object.values(verJunta(b, g[0], T0, null).duele!.votaron).map((x) => x!.porque), ["seguro", "sabia", "aqui"]);
});

test("sumarse a los demás existe desde la segunda votación, y una razón rara no detiene a nadie", () => {
  assert.ok(!porquesDe(1).includes("sumo") && porquesDe(2).includes("sumo")); assert.equal(porquesDe(1).length, 6);
  const una = votar("una-cosa", [[0, "sumo"], [1, "__proto__"], [2, { x: 1 }]]); assert.ok(una.ev!.filter((x) => x.tipo === "voto").every((x) => !("porque" in x.dato))); assert.equal(una.j.voto.mostrar, true, "los votos cuentan igual");
  let j = una.j; for (const p of una.g) j = jugar(j, p, { a: "listo" }, T0 + 60_000).j; const dos = votar("una-cosa", [[1, "sumo"], [1, "aqui"], [1, undefined]], { ...j, etapa: "voto", voto: { ...j.voto, vuelta: 2, votos: {}, mostrar: false, antes: una.j.voto.votos } });
  const d = dos.ev!.filter((x) => x.tipo === "voto").map((x) => x.dato); assert.deepEqual(d.map((x) => [x.porque, x.sumo]), [["sumo", true], ["aqui", false], [undefined, false]]);
  for (const x of ["", "toString", "constructor", null, 3, [], {}]) assert.ok(!esPorque(x) && !esCambio(x) && !esFue(x)); for (const k of Object.keys(PORQUES)) assert.ok(esPorque(k));
});

const crear = () => LISTA_PUESTOS.reduce((e, p) => entrar(e, p, `A-${p}`, `h-${p}`).e, nuevaSemana({ nombre: "X", color: "#00f2ff", ritmo: "guia", semilla: 4 }));
const haz = (e: Semana, p: Puesto, a: Accion) => { const r = actuar(e, p, a, T0); assert.equal(r.error, undefined); return r.e; };
/** Un día en que Finanzas llega y entrega con lo que contestó. */
const dia = (e: Semana, x: Record<string, unknown>) => { e = haz(abrirDia(e, T0).e, "finanzas", { a: "fichar", lugar: "oficina" }); const ve = vista(e, "finanzas", T0).yo.meta; e = haz({ ...e, ev: [] }, "finanzas", { a: "reporte", contar: [], ...x } as Accion); return { e: cerrarDia(e, T0), ve, dato: e.ev!.find((y) => y.tipo === "reflexion")?.dato }; };

test("al terminar el día dice qué cambiaría, y la siguiente vez el juego se lo recuerda y le pregunta cómo le fue", () => {
  const a = dia(crear(), { cambia: "preguntar", fue: "si" }); assert.equal(a.ve, null); assert.deepEqual(a.dato, { cambia: "preguntar" }, "sin meta anterior no hay cómo le fue");
  const b = dia(a.e, { cambia: "escuchar", fue: "medias" }); assert.equal(b.ve, "preguntar"); assert.deepEqual(b.dato, { cambia: "escuchar", dijo: "preguntar", fue: "medias" });
  const c = dia(b.e, { cambia: "igual", fue: "no" }); assert.equal(c.ve, "escuchar"); const d = dia(c.e, {}); assert.equal(d.ve, null, "si lo haría igual, no hay nada que recordar"); assert.equal(d.dato, undefined, "contestar no es obligatorio para el servidor");
  assert.equal(vista(b.e, "finanzas", T0).yo.meta, null, "la que acaba de decir se recuerda hasta el día siguiente"); assert.equal(dia(b.e, { cambia: "constructor", fue: "toString" }).dato, undefined);
  // Quien entra en su lugar no hereda la meta de otra persona.
  const otra = entrar(liberar(b.e, "finanzas", true), "finanzas", "Fer", "h2").e; assert.equal(otra.jugadores.finanzas!.meta, undefined); assert.ok(entrar(liberar(b.e, "finanzas"), "finanzas", "Beto", "h2").e.jugadores.finanzas!.meta, "si solo cambió de celular, sí");
});

test("lo que dice de sí misma se cuenta, nunca se califica", () => {
  const datos = semana(LISTA_PUESTOS, 3), sin: Dato[] = datos.filter((x) => x.tipo !== "reflexion").map((x) => { const { porque, ...dato } = x.dato as Record<string, never>; void porque; return { ...x, dato }; });
  assert.ok(datos.some((x) => x.dato.porque) && datos.some((x) => x.tipo === "reflexion"));
  for (const p of LISTA_PUESTOS) {
    assert.deepEqual(medir(datos, p), medir(sin, p)); const q = { apodo: "X", puesto: p, club: { nombre: "Y", color: "#fff" }, guion: CLUB }, h = resultado(q, datos, 5, "su"), votos = datos.filter((x) => x.puesto === p && x.tipo === "voto").length;
    assert.equal(h.peso.reduce((s, x) => s + x.veces, 0), votos); assert.equal(h.quiso.reduce((s, x) => s + x.veces, 0), datos.filter((x) => x.puesto === p && x.tipo === "reflexion").length); assert.deepEqual(h.peso.map((x) => x.veces), h.peso.map((x) => x.veces).toSorted((a, b) => b - a));
    assert.equal(h.decisiones, resultado(q, sin, 5, "su").decisiones, "pensar no cuenta como decidir"); const b = basica(q, datos, 5); if (b.meta) { assert.ok(!/harías igual/.test(b.meta.texto)); assert.equal(b.meta.hizo, datos.filter((x) => x.puesto === p && x.dato.fue === "si").length); }
  }
  const t: string[] = [...Object.values({ ...PORQUES, ...CAMBIOS }).map((x) => x.yo), ...Object.values(FUE)]; assert.ok(t.every((x) => x.length <= 34)); assert.equal(new Set(t).size, t.length); assert.equal(Object.keys(FACTORES).length, 12);
});
