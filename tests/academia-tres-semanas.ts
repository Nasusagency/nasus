/**
 * Las reglas que tiene que pasar cualquier historia de tres semanas jugada de punta a punta con las reglas de verdad: que pensarle rinda,
 * que nadie se atore, que a nadie le llegue lo que no le toca y que todo lo que se anota quepa en la base. Cada historia las corre en su archivo.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import { guionDe, type Acuerdo, type Tarea } from "@/lib/academia/guion";
import { FACTORES, hojas, medir, type Dato, type Factor } from "@/lib/academia/medir";
import { nombreDe, type Negocio } from "@/lib/academia/negocio";
import type { Asunto } from "@/lib/academia/bandeja";
import { resultado } from "@/lib/academia/resultado";
import { abrirDia, actuar, cerrarDia, cerrarPorJunta, entrar, nuevaSemana, pidePermiso, sinCasa, vista, vistaGuia, type Accion, type Semana } from "@/lib/academia/semana";
import { RONDAS } from "@/lib/academia/talleres";
import { NOMBRES, atiende, azar, frasesDe, malaDe, partida, respuestas, trae, type Perfil } from "./academia-robots";

/** Lo que cambia de una historia a otra. */
export type Historia = {
  /** Cómo la encuentran: las claves de sus problemas. */
  problemas: readonly string[];
  /** Una cualquiera, sacada al azar. */
  al: (az: () => number, problema?: string) => Negocio;
  /** Sus acuerdos como están escritos, sin revolver. */
  crudos: (n: Negocio, nombre: string) => readonly Acuerdo[];
  /** Igual, lo que le piden a cada puesto, si la historia lo tiene. */
  pide?: (n: Negocio, nombre: string) => readonly Omit<Asunto, "sirve">[];
};

const T0 = Date.UTC(2027, 0, 11, 20);
export const uno = <T,>(az: () => number, x: readonly T[]) => x[Math.floor(az() * x.length)];
/** Los textos están escritos en orden: 0 lo que cuesta, 1 lo de en medio y 2 lo fácil. En la partida salen revueltos: aquí se busca cuál quedó en cada lugar. */
export const lugarDe = (t: Tarea, k: 0 | 1 | 2) => (k ? t.sin![k - 1] : [0, 1, 2].find((i) => !t.sin!.includes(i))!) as 0 | 1 | 2;
export type Modo = { escoge: (az: () => number) => 0 | 1 | 2; tino: number };
export const AZAR: Modo = { escoge: (az) => uno(az, [0, 1, 2] as const), tino: 0.6 }, CUIDA: Modo = { escoge: (az) => (az() < 0.85 ? 0 : uno(az, [1, 2] as const)), tino: 0.8 }, FLOJO: Modo = { escoge: (az) => (az() < 0.85 ? 2 : uno(az, [0, 1] as const)), tino: 0.4 };

/** Una partida rápida: sin los minutos de las juntas, solo con lo que ahí se decide. `mira` ve cómo va en cada momento del día. */
export function juega(h: Historia, semilla: number, empresa: Negocio, m: Modo, gente: readonly Puesto[] = LISTA_PUESTOS, mira: (e: Semana) => void = () => {}): Semana {
  const az = azar(semilla); let e = nuevaSemana({ nombre: "", color: "", ritmo: "guia", semilla, empresa }); const g = guionDe(e), crudos = h.crudos(empresa, e.club.nombre);
  const haz = (p: Puesto, x: Accion) => { const r = actuar(e, p, x, T0); assert.equal(r.error, undefined, `${p}, día ${e.dia}, ${JSON.stringify(x)}`); e = { ...r.e, ev: undefined }; }, j = (p: Puesto) => e.jugadores[p]!;
  for (const p of gente) e = entrar(e, p, `A-${p}`, `h-${p}`).e;
  while (e.fase !== "final") {
    e = abrirDia(e, T0).e; const d = e.dia; assert.equal(e.fase, "abierto"); mira(e);
    for (const p of gente) haz(p, { a: "fichar", lugar: !sinCasa(j(p)) && az() < 0.15 ? "casa" : "oficina" });
    mira(e);
    for (const p of gente) {
      const t = g.turnos[p][d - 1].tarea; if (t.arma) { haz(p, { a: "arma", frases: frasesDe(t.arma, [0, 1, 2].map(() => m.escoge(az) < 2)) }); continue; }
      const i = lugarDe(t, m.escoge(az)), pide = pidePermiso(p, t.opciones![i]); if (pide && !gente.includes("finanzas")) { haz(p, { a: "tarea", i: lugarDe(t, 1) }); continue; }
      haz(p, { a: "tarea", i }); if (pide) haz("finanzas", { a: "autorizar", de: p, si: true });
    }
    mira(e);
    for (const a of g.acuerdos) if (a.dia === d && !e.acuerdos[a.id].cerrado) {
      const quiere = crudos.find((y) => y.id === a.id)!.opciones[m.escoge(az)].texto, i = a.opciones.findIndex((o) => o.texto === quiere) as 0 | 1 | 2, firman = a.firman.filter((p) => gente.includes(p)); if (!firman.length) continue;
      if (gente.length === 1) { haz(gente[0], { a: "decidir", id: a.id, i }); continue; }
      const van = [...firman, ...gente.filter((p) => !firman.includes(p))].slice(0, Math.max(2, firman.length)), r = cerrarPorJunta(e, { id: a.id, dia: d, opcion: i, gente: van, firmaron: a.minimo ? van : firman, lejos: van.filter((p) => j(p).lugar === "casa"), juntos: 18 * 60_000, ganadas: 3, rondas: 5, cara: [] }, T0);
      assert.equal(r.error, undefined, a.id); e = { ...r.e, ev: undefined };
    }
    mira(e);
    // Quien cuida consigue primero lo que falta; lo fácil es dejarlo para mañana, y mañana ya se pasó.
    for (const p of gente) for (const a of trae(e, g.bandeja, p)) {
      const k = m.escoge(az); if (k === 2 && az() < 0.8) continue;
      const i = a.opciones.findIndex((o) => o.texto === h.pide!(empresa, e.club.nombre).find((y) => y.id === a.id)!.opciones[k].texto) as 0 | 1 | 2, x = atiende(e, a, p, gente, !k, i, az() < 0.5); if (x) { haz(p, x); mira(e); }
    }
    for (const p of gente) if (j(p).horas >= 2) {
      const w = g.taller!(p, d); haz(p, { a: "taller", abre: true }); mira(e);
      while (j(p).taller!.n < RONDAS) { const q = w.ronda(j(p).taller!.n); if (q.datos.t === "memoria" && !j(p).taller!.ya) haz(p, { a: "taller", ya: true }); else haz(p, { a: "taller", r: az() < m.tino ? [...respuestas(q.datos)].find((r) => q.revisa(r)?.bien) : malaDe(q.datos) }); }
    }
    for (const p of gente) if (e.fase === "abierto") { if (j(p).ping === "espera") haz(p, { a: "ping", r: g.pings[d - 1].injusto ? "mostrar" : "voy" }); haz(p, { a: "reporte", contar: j(p).hechos.map((_, i) => i) }); }
    if (e.fase === "abierto") e = { ...cerrarDia(e, T0), ev: undefined };
    mira(e);
  }
  return e;
}
export const mitad = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)], neto = (e: Semana) => e.caja - e.deuda;

/** Las pruebas, para una historia. */
export function pruebaPartidas(h: Historia) {
  test("pensarle rinde: con cuidado se puede en los cinco problemas, y lo fácil se cobra después", () => {
    const todas: Record<"cuida" | "azar" | "flojo", Semana[]> = { cuida: [], azar: [], flojo: [] };
    for (const [k, id] of h.problemas.entries()) for (let s = 0; s < 3; s++) { const semilla = 1_000 * k + s + 1, empresa = h.al(azar(semilla * 7), id); for (const [nombre, m] of [["cuida", CUIDA], ["azar", AZAR], ["flojo", FLOJO]] as const) todas[nombre].push(juega(h, semilla, empresa, m)); }
    const de = (k: keyof typeof todas, f: (e: Semana) => number) => mitad(todas[k].map(f)), va = (e: Semana) => guionDe(e).pedido!(e).van / guionDe(e).pedido!(e).de, bien = (k: keyof typeof todas) => todas[k].filter((e) => neto(e) > 0).length, dice = JSON.stringify({ neto: [de("cuida", neto), de("azar", neto), de("flojo", neto)], bien: [bien("cuida"), bien("azar"), bien("flojo")] });
    assert.ok(de("cuida", neto) > de("azar", neto) + 60_000 && de("azar", neto) > de("flojo", neto) + 60_000, dice);
    // Con cuidado casi siempre sale; a lo fácil, casi nunca; y contestar por contestar es echar un volado.
    assert.ok(bien("cuida") >= 13 && bien("flojo") <= 1 && bien("azar") >= 2 && bien("azar") <= 12, dice); for (let k = 0; k < h.problemas.length; k++) assert.ok(todas.cuida.slice(k * 3, k * 3 + 3).filter((e) => neto(e) > 0).length >= 2, `${h.problemas[k]}: se puede`);
    for (const f of [(e: Semana) => e.aficion, (e: Semana) => e.confianza]) assert.ok(de("cuida", f) > de("azar", f) + 5 && de("azar", f) > de("flojo", f) + 5, dice);
    assert.ok(de("cuida", va) > 0.9 && de("flojo", va) < 0.8, "el pedido grande también se nota"); assert.ok(de("cuida", (e) => e.animo) < de("azar", (e) => e.animo) + 8, "cuidar no es gratis: el equipo no queda más contento por eso");
  });

  test("a nadie le llega lo que solo sabe otra persona, lo que va a pasar ni la respuesta de nada", () => {
    // Claves que solo existen en el servidor. `trae` y `si` sí viajan: es lo que le faltó a su correo, ya mandado.
    const prohibidas = /"(llave|otras|pidio|semilla|efecto|bandera|banderas|buenas|duele|clase|sin|revisa|porque|niveles|delicados|jugadores|injusto|deuda|sirve|toca|falta|tarde|como":"(?!junta|solo|becario|nadie))"/, junto = (x: unknown) => JSON.stringify(x).slice(1, -1);
    let vistas = 0, pendientes = 0; for (const [s, problema] of [[1, h.problemas[0]], [2, h.problemas[4]]] as const) {
      const empresa = h.al(azar(s + 700), problema);
      juega(h, s + 60, empresa, AZAR, LISTA_PUESTOS, (e) => {
        if (e.fase === "final") return; const g = guionDe(e), d = e.dia - 1, sale = (de: string, V: string, texto: string | undefined, que: string) => assert.ok(!texto || !V.includes(junto(texto)), `día ${e.dia}, a ${de} le llega ${que}: ${texto}`);
        const guia = JSON.stringify(vistaGuia(e)); assert.doesNotMatch(guia, /"(llave|firma|jefe|cierto|hechos|sabes|notas|semilla|banderas|deuda)"/);
        for (const p of LISTA_PUESTOS) {
          const v = vista(e, p, T0), V = JSON.stringify(v), pend = v.pendientes ?? [], suyas = new Set([...v.notas.map((n) => n.texto), ...pend.flatMap((x) => (x.sabes ? [x.sabes.dice] : []))]), j = e.jugadores[p]!; vistas++;
          assert.equal(V.match(prohibidas), null, `${p}: ${V.match(prohibidas)}`); assert.deepEqual(V.match(/"firma":"\d+"/g), [`"firma":"${j.firma}"`]); assert.equal(/"debe":/.test(V), p === "finanzas" && !!j.lugar);
          for (const q of LISTA_PUESTOS) {
            for (const [k, t] of g.turnos[q].entries()) {
              for (const n of t.notas) if (!suyas.has(n.texto)) { sale(p, V, n.texto, `una nota de ${q}`); sale("quien guía", guia, n.texto, `una nota de ${q}`); }
              if (k > d || q !== p) sale(p, V, t.tarea.cuerpo, `la tarea de ${q} del día ${k + 1}`);
              // Qué pasa con cada opción solo se sabe después de escogerla.
              if (k === d && q === p && j.tarea.estado !== "hecha") for (const o of [...(t.tarea.opciones ?? []), ...Object.values(t.tarea.arma?.niveles ?? {})]) sale(p, V, o.paso, "lo que va a pasar con su tarea");
            }
            if (q !== p) { const w = v.visita?.dice; sale(p, V, w === vista(e, q, T0).visita?.dice ? undefined : vista(e, q, T0).visita?.dice, `la visita de ${q}`); }
          }
          for (const a of g.acuerdos) {
            for (const [q, t] of Object.entries(a.sabes)) if (q !== p || a.dia !== e.dia) { sale(p, V, t, `lo que sabe ${q}`); sale("quien guía", guia, t, `lo que sabe ${q}`); }
            if (a.dia > e.dia) sale(p, V, a.cuerpo, "un acuerdo de otro día"); if (a.dia === e.dia && !e.acuerdos[a.id].cerrado) for (const o of a.opciones) sale(p, V, o.paso, "lo que va a pasar con un acuerdo");
          }
          // De un pendiente: solo los suyos, sin decir que falta algo ni qué va a pasar. Lo que sabe otro puesto, cuando ya se lo contaron.
          for (const a of g.bandeja ?? []) {
            const x = pend.find((y) => y.id === a.id), s = e.asuntos?.[a.id]; if (x) { assert.ok(x.de === a.de && (s!.de === p || a.p === p)); pendientes++; } else for (const t of [a.dice, a.ves]) sale(p, V, t, "un pendiente que no es suyo");
            if (!x?.pregunta?.contesta) sale(p, V, a.falta?.dice, "lo que no ha preguntado"); if (a.toca && !suyas.has(a.toca.sabe)) sale(p, V, a.toca.sabe, "lo que sabe otro puesto de un pendiente");
            if (!x?.fin) for (const o of a.opciones) sale(p, V, o.paso, "lo que va a pasar con un pendiente"); if (s?.fin?.opcion !== null) sale(p, V, a.tarde.paso, "qué pasa si se le pasa la fecha"); for (const t of [a.dice, a.falta?.dice, a.toca?.sabe]) sale("quien guía", guia, t, "un pendiente");
          }
          for (const t of g.titulares) if (t.dia > e.dia) sale(p, V, t.nota, "un titular de otro día");
          if (v.visita?.opciones.length) for (const o of [false, true].flatMap((casa) => g.visita!(p, e.dia, casa)?.opciones ?? [])) sale(p, V, o.paso, "lo que va a pasar con la visita");
          assert.ok(!v.equipo.some((o) => Object.keys(o).some((k) => !["puesto", "cargo", "apodo", "lugar", "listo"].includes(k)))); assert.doesNotMatch(JSON.stringify(v.tiki ?? {}), /"(claro|exagerado|soso)"/);
        }
      });
    }
    assert.ok(vistas > 1_000, String(vistas)); if (h.pide) assert.ok(pendientes > 300, String(pendientes));
  });

  test("con una, dos, tres o cinco personas nadie se atora: los quince días pasan y todo queda decidido por alguien", () => {
    for (const [i, gente] of ([["prensa"], ["finanzas", "operaciones"], ["deportiva", "patrocinios", "prensa"], LISTA_PUESTOS] as Puesto[][]).entries()) {
      const e = juega(h, 40 + i, h.al(azar(i + 90)), AZAR, gente), como = Object.values(e.acuerdos).map((f) => f.cerrado?.como ?? "abierto"); assert.deepEqual([e.dia, e.fase], [15, "final"]); assert.ok(!como.includes("abierto") && !como.includes("nadie"), String(como));
      if (gente.length === 5) assert.ok(como.every((x) => x === "junta")); else assert.ok(como.includes("becario"), "lo de un puesto vacío lo resuelve el becario");
      for (const p of gente) { const v = vista(e, p, T0); assert.equal(v.final!.total, como.filter((x) => x !== "becario").length, "lo que resolvió el becario no se les cuenta"); assert.ok(v.final!.pedido && v.noche.length > 3); }
    }
  });

  test("tres semanas con robots y sus juntas: cada dato cabe en la base, cada quien tiene su resultado y de nadie más se habla", () => {
    const cuantos: number[] = [];
    for (const [s, n] of [[1, 5], [2, 3], [3, 2]] as const) {
      const g = LISTA_PUESTOS.slice(0, n), empresa = h.al(azar(s + 300)), { e, datos } = partida(g, s, () => ({}), 0, empresa), guion = guionDe(e);
      assert.deepEqual([e.dia, e.fase], [15, "final"]); assert.ok(Object.values(e.acuerdos).every((f) => f.cerrado));
      for (const x of datos) { assert.ok(LISTA_PUESTOS.includes(x.puesto) && x.dia >= 1 && x.dia <= 15, JSON.stringify(x)); assert.match(x.tipo, /^[a-z_]{2,24}$/); if (x.junta !== null) assert.match(x.junta, /^[a-z-]{3,20}$/); assert.ok(JSON.stringify(x.dato).length < 400, JSON.stringify(x)); for (const y of Object.values(x.dato)) assert.ok(typeof y !== "string" || y.length <= 24, `nada escrito por nadie: ${y}`); }
      assert.ok(JSON.stringify(e).length < 45_000, `la partida pesa ${JSON.stringify(e).length}`); assert.ok(datos.length < 5_000, String(datos.length));
      for (const p of g) {
        const peso = JSON.stringify(vista(e, p, T0)).length; assert.ok(peso < 45_000, `lo que baja el celular pesa ${peso}`);
        for (const voz of ["tu", "su"] as const) {
          const r = resultado({ apodo: NOMBRES[p], puesto: p, club: e.club, guion }, datos, 15, voz), texto = JSON.stringify({ ...r, apodo: "", casa: [] }); // Lo que va entre «» son las opciones como salieron en el juego; de la persona nunca se dice.
          assert.ok(!/undefined|NaN|minti|mentir|escond/.test(texto.replace(/«[^»]*»/g, "«»"))); cuantos.push(r.lineas.length); assert.ok(r.lineas.length >= 6, `${p}: ${r.lineas.map((x) => x.f)}`); assert.equal(r.dias, 15); assert.ok(r.diario.length > 8 && r.diario.some((x) => /de la semana 3$/.test(x.dia)));
          // «Beto» también es alguien del taller en la historia: de ese sí se puede hablar.
          for (const q of g) if (q !== p && q !== "finanzas") assert.ok(!new RegExp(`(?<!\\p{L})${NOMBRES[q]}(?!\\p{L})`, "u").test(texto), `sale ${NOMBRES[q]} en lo de ${NOMBRES[p]}`);
        }
      }
      const libro = hojas(e.club.nombre, guion, Object.fromEntries(g.map((p) => [p, NOMBRES[p]])), datos as Dato[]), filas = libro.find((x) => x.nombre === "Decisiones")!.filas, que = filas[0].indexOf("Qué escogió"); assert.equal(filas.length, datos.length + 1);
      for (const [i, x] of datos.entries()) if (typeof x.dato.opcion === "number") assert.ok(filas[i + 1][que], JSON.stringify(x)); assert.ok(vistaGuia(e).puestos.length === 5);
    }
    assert.ok(cuantos.reduce((a, b) => a + b, 0) / cuantos.length > 8.5, `de cuántos de los diez temas se alcanza a decir algo en tres semanas: ${cuantos}`);
  });

  test("tres semanas distinguen a quien actúa distinto, también en lo que solo hay en estas historias", () => {
    const poco: Partial<Perfil> = { tino: 0.15, cuenta: 0.1, claro: 0.1, cumple: 0.3, terco: 0.1, pregunta: 0.05 }, mucho: Partial<Perfil> = { tino: 0.95, cuenta: 0.9, claro: 0.95, cumple: 1, terco: 0.9, pregunta: 0.95 }, dif = new Map<Factor, number[]>();
    for (const s of [1, 2]) { const [a, b]: Puesto[] = s === 1 ? ["prensa", "operaciones"] : ["patrocinios", "deportiva"], { datos } = partida([...LISTA_PUESTOS], s + 60, (p) => (p === a ? poco : p === b ? mucho : {}), 0, h.al(azar(s + 700))), x = medir(datos, a), y = medir(datos, b); for (const f of Object.keys(FACTORES) as Factor[]) if (x[f].valor !== null && y[f].valor !== null) dif.set(f, [...(dif.get(f) ?? []), y[f].valor! - x[f].valor!]); }
    if (process.env.VER) console.log(Object.fromEntries(dif)); for (const f of ["entenderse", "compartir", "escribir", "organizarse", "sostener", "numeros", ...(h.pide ? (["seguimiento", "aclarar"] as const) : [])] as const) assert.ok(dif.get(f)?.every((d) => d > 12), `${f}: ${dif.get(f)}`);
  });

  test("ni el orden ni el número delatan cuál conviene: en cada partida salen en otro lugar", () => {
    const n = { acuerdo: [0, 0, 0], tarea: [0, 0, 0], becario: [0, 0, 0], duele: [0, 0, 0, 0], frase: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    for (let s = 1; s <= 40; s++) {
      const empresa = h.al(azar(s)), g = guionDe({ semilla: s, empresa }), crudos = h.crudos(empresa, nombreDe(empresa)); assert.equal(guionDe({ semilla: s, empresa }), g);
      for (const a of g.acuerdos) { const c = crudos.find((y) => y.id === a.id)!; n.acuerdo[a.opciones.findIndex((o) => o.texto === c.opciones[0].texto)]++; n.becario[a.becario]++; assert.equal(a.opciones[a.becario].texto, c.opciones[c.becario].texto);
        for (const [k, o] of a.opciones.entries()) { const r = c.opciones.findIndex((y) => y.texto === o.texto), le = (y: typeof a, z: number) => y.duele.por[z].a.map((q) => y.duele.quienes[q]).sort(); assert.deepEqual(le(a, k), le(c, r), a.id); assert.equal(a.duele.por[k].porque, c.duele.por[r].porque); for (const q of a.duele.por[k].a) n.duele[q]++; } }
      for (const p of LISTA_PUESTOS) for (const { tarea: t } of g.turnos[p]) { if (t.opciones) n.tarea[lugarDe(t, 0)]++; else t.arma!.frases.forEach(([, que], i) => { if (typeof que === "number") n.frase[i]++; }); }
    }
    for (const [k, x] of Object.entries(n)) { const usa = x.filter((y) => y), justo = usa.reduce((a, b) => a + b, 0) / usa.length; assert.ok(usa.length >= 3 && usa.every((y) => y > justo * 0.6 && y < justo * 1.4), `${k}: ${x}`); }
  });
}
