import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dilemas, votoDe } from "@/lib/academia/dilema";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { guionDe } from "@/lib/academia/guion";
import { medir, sinFaltas, type Dato } from "@/lib/academia/medir";
import { resultado } from "@/lib/academia/resultado";
import { EN_CASA, PLATICA, VOTO } from "@/lib/academia/resultado-textos";
import { NOTA_MAX, anotar, entrar, justificar, liberar, nuevaSemana, type Semana } from "@/lib/academia/semana";
import { NOMBRES, NORMAL, partida } from "./academia-robots";

const EMP = { giro: "velas", lugar: "guadalajara", problema: "deuda" } as never;
const CASOS = [partida([...LISTA_PUESTOS], 11, () => NORMAL), partida(["deportiva", "finanzas", "prensa"], 12, () => NORMAL), partida([...LISTA_PUESTOS], 21, () => NORMAL, 0, EMP), partida(["finanzas", "operaciones"], 22, () => NORMAL, 0, EMP)];
const quien = (e: Semana, p: Puesto) => ({ apodo: NOMBRES[p], puesto: p, club: e.club, guion: guionDe(e) });

test("una decisión de cada semana: la más difícil, con lo que sabía, lo que se contó y qué votó", () => {
  let cambios = 0, distintas = 0, diarios = 0, marcadas = 0, todas = 0;
  for (const { e, datos } of CASOS) {
    const g = guionDe(e), semanas = g.dias / 5, gente = LISTA_PUESTOS.filter((p) => e.jugadores[p]);
    for (const p of gente) for (const voz of ["su", "tu"] as const) {
      const o = dilemas(quien(e, p), e, datos, voz); const suyos = (w: number) => g.acuerdos.filter((a) => Math.ceil(a.dia / 5) === w && datos.some((y) => y.puesto === p && y.tipo === "voto" && y.junta === a.id)), espera = Array.from({ length: semanas }, (_, w) => suyos(semanas - w)).flatMap((v) => v.find((a) => a.platica) ?? v.at(-1) ?? []);
      assert.deepEqual(o.map((x) => x.id), espera.map((a) => a.id), "la que trae la plática para la casa o, si no fue, la última que votó; de la más nueva a la más vieja"); marcadas += espera.filter((a) => a.platica).length; todas += espera.length;
      for (const x of o) {
        const a = g.acuerdos.find((y) => y.id === x.id)!, f = e.acuerdos[x.id], mios = datos.filter((y) => y.puesto === p && y.tipo === "voto" && y.junta === x.id);
        assert.equal(x.final, mios.at(-1)!.dato.opcion); assert.equal(x.firmo, f.cerrado!.decidido ? f.opcion : null); assert.deepEqual(x.opciones, a.opciones.map((y) => y.texto)); assert.ok(!/al menos|\.\S/.test(x.cuerpo) && x.cuerpo.length > 60, x.cuerpo);
        cambios += Number(x.primero !== x.final); distintas += Number(x.firmo !== null && x.firmo !== x.final); diarios += Number(!!x.diario);
        // De los demás: solo lo que sí contaron, sin decir quién. De quien se calló no sale nada.
        assert.equal(x.suya, a.cuenta[p] ?? null); for (const q of gente) if (q !== p) { const conto = datos.some((y) => y.puesto === q && y.tipo === "carta" && y.junta === x.id && y.dato.que === "todo"); assert.equal(x.mesa.includes(a.cuenta[q]!), conto, `${x.id} ${q}`); }
        const t = JSON.stringify(x), historia = JSON.stringify(g.acuerdos); for (const q of LISTA_PUESTOS) if (!historia.includes(NOMBRES[q])) assert.ok(!new RegExp(`(?<!\\p{L})${NOMBRES[q]}(?!\\p{L})`, "u").test(t), `sale ${NOMBRES[q]}`); assert.ok(!/undefined|NaN|callar|guard[óo]|minti/i.test(JSON.stringify([x.pesaba, x.preguntas])));
        assert.equal(x.preguntas.length, voz === "su" ? 2 : 1); if (voz === "su") assert.equal(x.preguntas[1], a.platica ?? PLATICA.casa);
      }
    }
  }
  assert.ok(cambios > 0 && distintas > 0 && diarios > 0 && marcadas > todas * 0.7, `${cambios} ${distintas} ${diarios} ${marcadas} de ${todas}`);
});

test("solo de semanas que ya cerraron, y nunca lo de quien tuvo el puesto antes", () => {
  const { e, datos } = CASOS[2], q = quien(e, "finanzas"), va = (dia: number, fase: Semana["fase"]) => dilemas(q, { ...e, dia, fase }, datos.filter((x) => x.dia <= dia), "su").map((x) => x.dia);
  assert.deepEqual([va(4, "noche"), va(5, "abierto"), va(5, "noche"), va(6, "abierto"), va(10, "noche"), va(15, "final")].map((x) => x.length), [0, 0, 1, 1, 2, 3]); assert.deepEqual(va(15, "final"), ["Viernes de la semana 3", "Viernes de la semana 2", "Viernes"]);
  const i = datos.findIndex((x) => x.dia === 8), con: Dato[] = [...datos.slice(0, i), { ...datos[i], junta: null, puesto: "finanzas", tipo: "relevo", dato: { antes: "Zoe" } }, ...datos.slice(i)]; assert.equal(dilemas(q, e, con, "su").length, 2, "lo de la primera semana era de otra persona");
  assert.equal(dilemas(q, e, [], "su").length, 0); assert.equal(votoDe([], "nomina"), null);
});

test("quien decidió sin junta y quien se quedó sin firmar también tienen su dilema", () => {
  const g = guionDe({ semilla: 3 }), a = g.acuerdos.find((x) => x.platica)!, base = { fase: "final" as const, dia: 5, diario: [] }, q = { apodo: "X", puesto: "finanzas" as const, club: { nombre: "Y", color: "#fff" }, guion: g }, f = { firmas: {}, sala: null, cita: null, junta: null };
  const solo = dilemas(q, { ...base, acuerdos: { [a.id]: { ...f, opcion: 1, firmas: { finanzas: "persona" }, cerrado: { paso: "Pasó.", decidido: true, como: "solo" } } } }, [], "su")[0]; assert.deepEqual([solo.primero, solo.final, solo.firmo, solo.pesaba, solo.mesa.length], [1, 1, 1, null, 0]);
  const voto = { tipo: "voto", junta: a.id, puesto: "finanzas", dia: a.dia, dato: { vuelta: 1, opcion: 2, solo: true, porque: "gente" }, creado_at: "2026-12-31T20:00:00Z" } as never, nada = dilemas(q, { ...base, acuerdos: { [a.id]: { ...f, opcion: null, cerrado: { paso: a.nadie.paso, decidido: false, como: "nadie" } } } }, [voto], "su")[0];
  assert.deepEqual([nada.final, nada.firmo, nada.paso, nada.pesaba], [2, null, a.nadie.paso, "Pesó más a quién le afectaba."]);
});

test("las preguntas para la casa no regañan, no dan la respuesta y no repiten", () => {
  const casa = [guionDe({ semilla: 1 }), guionDe({ semilla: 1, empresa: EMP })].flatMap((g) => g.acuerdos.flatMap((a) => (a.platica ? [a.platica] : []))), t = [...casa, PLATICA.casa, ...(["igual", "otra", "cambio", "firmaron", "nada"] as const).flatMap((k) => [...PLATICA[k]])];
  assert.equal(casa.length, 4); assert.equal(new Set([...t, ...EN_CASA]).size, t.length + EN_CASA.length); for (const x of t) { assert.ok(x.length <= 110, x); assert.doesNotMatch(x, /—|\s{2}|correct|debió|(^|\s)(él|ella)(?!\p{L})|hij[oa]/iu); }
});

test("el informe dice en qué situación decidía, qué votó cada día y hasta dónde llega", () => {
  for (const { e, datos } of CASOS) for (const p of LISTA_PUESTOS.filter((x) => e.jugadores[x])) {
    const firmado = Object.fromEntries(Object.entries(e.acuerdos).flatMap(([id, f]) => (f.cerrado?.decidido ? [[id, f.opcion!]] : []))), h = resultado({ ...quien(e, p), firmado }, datos, e.dia, "su"), votos = h.diario.flatMap((x) => x.votos), g = guionDe(e);
    assert.equal(votos.length, new Set(datos.filter((x) => x.puesto === p && x.tipo === "voto").map((x) => x.junta)).size); for (const v of votos) assert.match(v.texto, /^(Votó por|Primero votó por) «[^»]+»/); assert.ok(h.puesto.startsWith(`${g.puestos[p].nombre}: `) && h.puesto.endsWith("."));
    assert.ok(h.situacion.length >= 2 && h.limites.length === 3); assert.match(h.situacion.at(-1)!, /^Jugaron \d personas/);
    for (const l of h.lineas) if (l.semanas) { assert.ok(e.dia > 5); assert.match(l.semanas, /^Semana 1: \d+ de \d+\. Semana 2: \d+ de \d+\. Semana 3: \d+ de \d+\.$/); }
  }
  assert.ok(CASOS.slice(2).some(({ e, datos }) => resultado(quien(e, "finanzas"), datos, 15, "su").lineas.some((l) => l.semanas)));
});

test("las comillas de adentro de una opción no se confunden con las de afuera", () => {
  assert.equal(VOTO.uno("Publicar: «Es falso»")[1], "Votó por «Publicar: “Es falso”»."); assert.equal(VOTO.uno("«En tu casa en tres días»")[0], "Votaste por «En tu casa en tres días»."); assert.equal(VOTO.dos("A", "B")[1], "Primero votó por «A» y al final por «B»."); assert.equal(VOTO.firmaron("«A» y «B»")[0], "Se firmó «“A” y “B”».");
});

test("quien guía corrige: una falta con motivo deja de contar y puede dejar una nota", () => {
  let e = entrar(nuevaSemana({ nombre: "X", color: "#00f2ff", ritmo: "guia", semilla: 1 }), "finanzas", "Fer", "h").e; e = { ...e, dia: 3 };
  assert.match(justificar(e, "prensa", 1, true).error!, /nadie|existe/); for (const d of [0, 4, 1.5, "2", null]) assert.ok(justificar(e, "finanzas", d, true).error); e = justificar(justificar(e, "finanzas", 3, true).e, "finanzas", 1, true).e; assert.deepEqual(e.faltas!.finanzas, [1, 3]); assert.deepEqual(justificar(e, "finanzas", 1, true).e.faltas!.finanzas, [1, 3]); assert.deepEqual(justificar(e, "finanzas", 1, false).e.faltas!.finanzas, [3]);
  e = anotar(e, "finanzas", `  Tuvo ${"x".repeat(900)}<b> `).e; assert.equal(e.notas!.finanzas!.length, NOTA_MAX); assert.ok(!/[<>]/.test(anotar(e, "finanzas", "a<b>c").e.notas!.finanzas!)); assert.equal(anotar(e, "finanzas", "  ").e.notas!.finanzas, undefined); assert.match(anotar(e, "prensa", "x").error!, /nadie/);
  const otra = liberar(e, "finanzas", true); assert.equal(otra.notas!.finanzas, undefined); assert.equal(otra.faltas!.finanzas, undefined); assert.ok(liberar(e, "finanzas").notas!.finanzas, "si solo cambió de celular, sigue");
  const d = (dia: number, llego: boolean) => ({ tipo: "dia", junta: null, puesto: "finanzas", dia, dato: { llego, termino: llego, entrego: llego }, creado_at: "2026-12-31T20:00:00Z" }) as Dato, datos = [d(1, false), d(2, true), d(3, true), d(4, true), d(5, true)];
  assert.equal(medir(datos, "finanzas").organizarse.valor, 80); assert.equal(medir(sinFaltas(datos, { finanzas: [1] }), "finanzas").organizarse.valor, 100); assert.equal(sinFaltas(datos, { finanzas: [2], prensa: [1] }).length, 5, "un día al que sí llegó no se quita"); assert.equal(sinFaltas(datos), datos);
});

test("a la familia, mientras juegan, no le llega cómo le va: solo cuánto platica y las decisiones que ya cerraron", () => {
  const s = readFileSync("lib/academia/resultado-store.ts", "utf8"), p = readFileSync("app/academia/informe/[clave]/page.tsx", "utf8"), a = readFileSync("app/academia/_ui/Avance.tsx", "utf8");
  assert.match(s, /if \(r\.e\.fase === "final"\) return \{ hoja:/); assert.match(s, /const \{ apodo, club, cargo, puesto, cuenta, convivio \} = h; return \{ avance: \{ voz, apodo, club, cargo, puesto, cuenta, convivio, \.\.\.m,/); assert.match(p, /referrer: "no-referrer"/);
  assert.doesNotMatch(a, /practicar|fuertes|lineas|jefe|valor|h\.nota === /); assert.doesNotMatch(readFileSync("app/academia/_ui/Dilema.tsx", "utf8"), /fetch|localStorage|sessionStorage/, "lo que escoge quien lo lee se queda en su pantalla");
});
