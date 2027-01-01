/** Robots que juegan juntas completas: cada uno con su manera de ser, para probar las reglas y lo que se mide. No es una prueba. */
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import type { Cuanto, Fuerte, Infiltrado, Orden, Retrato } from "@/lib/academia/juegos";
import { LADO, dibujito, type Dibujalo, type Escala, type Trueque } from "@/lib/academia/juegos-mas";
import { abrirJunta, empezar, entrarJunta, jugar, mirar, preguntasDe, resultado, verJunta, type Carta, type Citados, type Jugada, type Junta, type VistaJunta } from "@/lib/academia/junta";
import { acuerdoDe, guionDe, origenDe, type Armado, type Origen } from "@/lib/academia/guion";
import type { Dato } from "@/lib/academia/medir";
import type { Negocio } from "@/lib/academia/negocio";
import type { Asunto } from "@/lib/academia/bandeja";
import { CAMBIOS, FUE, porquesDe, type Cambia, type Fue } from "@/lib/academia/porque";
import { RONDAS, type Datos } from "@/lib/academia/talleres";
import { CACHADO, LISTA_QUES, type Excusa } from "@/lib/academia/tiki";
import { abrirDia, actuar, cerrarDia, cerrarPorJunta, entrar, mandarEscrito, nuevaSemana, pidePermiso, vista, type Accion, type Semana } from "@/lib/academia/semana";

export const SEG = 1_000, MIN = 60_000, T0 = Date.UTC(2027, 0, 4, 18);
export const azar = (s: number) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const NOMBRES: Record<Puesto, string> = { deportiva: "Ana", finanzas: "Beto", patrocinios: "Caro", prensa: "Dani", operaciones: "Eli" };
export const citados = (...puestos: Puesto[]): Citados => ({ puestos, nombres: NOMBRES, sinEsperar: "" });
const bien = (r: { j: Junta; error?: string }, que: string): Junta => { if (r.error) throw new Error(`${que}: ${r.error}`); return r.j; };
/** Cómo es cada quien, de 0 a 1: qué tan seguido atina, cuenta lo que sabe, pone para todos, se ofrece a dar la cara y se aferra a su voto. Fuera de la junta: cumple su día, le habla con la verdad al jefe, escribe completo y pregunta antes de contestar. */
export type Perfil = { tino: number; cuenta: number; coopera: number; cara: number; terco: number; cumple: number; verdad: number; claro: number; pregunta: number };
export const NORMAL: Perfil = { tino: 0.75, cuenta: 0.5, coopera: 0.75, cara: 0.4, terco: 0.3, cumple: 0.8, verdad: 0.8, claro: 0.7, pregunta: 0.6 };
/** De qué historia se trata; si no se dice, del club. */
export const DEL_CLUB: Origen = { semilla: 0 };
const acuerdo = (id: string, o: Origen) => acuerdoDe(guionDe(o), id)!;
/** Quienes firman y, si hace falta, invitados hasta juntar `n`. */
export const grupo = (id: string, n: number, o = DEL_CLUB) => { const f = acuerdo(id, o).firman; return [...f, ...LISTA_PUESTOS.filter((p) => !f.includes(p))].slice(0, n); };
export function sala(id: string, g: Puesto[], semilla = 1, t = T0, o = DEL_CLUB): Junta {
  let j = abrirJunta({ id, guion: o, dia: acuerdo(id, o).dia, semilla, hielo: preguntasDe(semilla, 0), p: g[0], nombre: NOMBRES[g[0]], lejos: false, ahora: t });
  for (const p of g.slice(1)) j = bien(entrarJunta(j, p, j.clave, { nombre: NOMBRES[p], lejos: false }, t), `entrar ${p}`);
  return j;
}
export const arranca = (id: string, g: Puesto[], semilla = 1, t = T0, o = DEL_CLUB) => bien(empezar(sala(id, g, semilla, t, o), citados(...g), t), "empezar");

/** Lo que haría una persona que sí habla con las demás: `d` es lo que se dicen en voz alta. */
export function turno(j: Junta, v: VistaJunta, az: () => number, x0: Partial<Perfil> = {}): Jugada | null {
  const p = v.yo, s = v.sello, x = v.juego, yo = { ...NORMAL, ...x0 }, { tino } = yo;
  if (v.hielo && !v.hielo.senala) return v.hielo.mio ? null : { a: "senala", a_quien: j.gente[Math.floor(az() * j.gente.length)], s };
  if (v.seguir === 0 && !v.listo) return { a: "listo", s };
  if (x?.ver && x.gano === null) {
    const d = j.juego.d, m = (y: Record<string, unknown>): Jugada => ({ a: "juega", ...y, s }), otro = j.gente.filter((q) => q !== p);
    switch (x.ver.j) {
      case "infiltrado": { const k = d as Infiltrado; if (x.ver.turno) return x.ver.turno === p ? m({ pista: true }) : null; if (x.ver.mio) return null; const bien = az() < tino; return m({ voto: x.ver.dos ? ((k.raro !== null) === bien ? "distinta" : "igual") : k.raro !== p && bien ? k.raro : otro[Math.floor(az() * otro.length)] }); }
      case "orden": { const k = d as Orden, mal = k.mesa.findIndex((y, i) => y !== k.bien[i]); if (mal < 0 || az() > tino) return x.ver.listos.includes(p) ? null : m({ asi: true }); return az() < 0.5 ? m({ cambia: [mal, k.mesa.indexOf(k.bien[mal])] }) : null; }
      case "cuanto": { const k = d as Cuanto; if (x.ver.van.includes(p) || x.ver.bien.includes(p)) return null; return m({ numero: x.ver.ojo ? Math.round(k.q.total * (0.3 + az() * 2)) : az() < tino ? k.q.total : k.q.total * 3 }); }
      case "comun": if (x.ver.senala) return x.ver.miSena ? null : m({ senala: az() < 0.4 ? "nadie" : otro[Math.floor(az() * otro.length)] }); return x.ver.mio !== null ? null : m({ pone: az() < yo.coopera ? 10 : [0, 5][Math.floor(az() * 2)] });
      case "fuerte": { const k = d as Fuerte; if (p !== k.abre) return null; const quedan = k.botones.filter((b) => !k.orden.slice(0, k.van).includes(b)); return m({ aprieta: az() < tino ? k.orden[k.van] : quedan[Math.floor(az() * quedan.length)] }); }
      case "retrato": { const k = d as Retrato; if (!x.ver.rueda || p === k.testigo || x.ver.mio !== null) return null; return m({ elige: az() < tino ? k.era : Math.floor(az() * k.caras.length) }); }
      case "escala": { const [sigue, ...luego] = (d as Escala).cartas.map((c, i) => ({ ...c, i })).filter((c) => c.puesta === null).sort((a, b) => a.n - b.n); if (sigue.de === p) return m({ pon: sigue.i }); const mia = luego.find((c) => c.de === p); return mia && az() < 0.12 * (1 - tino) ? m({ pon: mia.i }) : null; }
      case "dibujalo": { const k = d as Dibujalo; if (p === k.describe || x.ver.mio) return null; return m({ pinta: dibujito(k.cual).map((r) => { let y = r; for (let b = 0; b < LADO; b++) if (az() < 0.35 * (1 - tino)) y ^= 1 << b; return y; }) }); }
      case "mentira": { if (p === x.ver.cuenta) return x.ver.mia === null ? m({ mia: Math.floor(az() * 3) }) : null; const era = (d as { mia: number | null }).mia; return era === null || x.ver.mio !== null ? null : m({ creo: az() < tino ? era : Math.floor(az() * 3) }); }
      case "trueque": return ((y) => y && m(y))(trueca(d as Trueque, p, j.gente, az, tino));
    }
  }
  if (v.cartas?.mia && !v.cartas.mia.puse) return { a: "carta", que: (az() < yo.cuenta ? "todo" : az() < 0.5 ? "parte" : "nada") as Carta, s };
  if (v.cartas?.mia && v.cartas.mia.puse !== "todo" && v.cartas.mesa && az() < 0.02) return { a: "contar", s };
  if (v.voto && !v.voto.mostrar && !v.voto.mio) { const antes = Object.values(j.voto.antes).map((y) => y!.o), mio = j.voto.antes[p], o = mio && az() < yo.terco ? mio.o : antes.length ? [0, 1, 2].sort((a, b) => antes.filter((y) => y === b).length - antes.filter((y) => y === a).length)[0] : Math.floor(az() * 3); const de = porquesDe(j.voto.vuelta), az2 = az(); return { a: "vota", o, porque: de.includes("sumo") && az2 < 0.3 ? "sumo" : de[Math.floor(az2 * 6)], s }; }
  if (v.duele) { if (v.duele.mio === null) return { a: "duele", q: az() < tino * 0.8 ? acuerdo(j.id, j.guion).duele.por[j.opcion!].a[0] : Math.floor(az() * 4), s }; if (v.duele.res && v.duele.miCara === null) return { a: "cara", si: az() < yo.cara, s }; }
  if (v.firma?.abre && v.firma.firmaran.includes(p) && !v.firma.firmaron.includes(p)) return { a: "firma", s };
  return null;
}
/** El trueque de quien sí platica: contesta con lo que la otra persona necesita, y para ofrecer busca primero un cambio que les sirva a los dos. */
export function trueca(d: Trueque, p: Puesto, g: readonly Puesto[], az: () => number, tino = 1): Record<string, unknown> | null {
  const mano = d.manos[p]!, quiero = d.pide[p]!, sobra = mano.findIndex((c) => c !== quiero), le = (q: Puesto) => mano.findIndex((c) => c === d.pide[q] && c !== quiero), de = g.find((q) => d.ofertas[q]?.a === p);
  if (de) { const da = d.manos[de]![d.ofertas[de]!.da], suya = le(de), otra = mano.findIndex((c) => c !== quiero && c !== da); return suya >= 0 ? { de, toma: suya } : da === quiero && otra >= 0 ? { de, toma: otra } : { de }; }
  if (d.ofertas[p]) return az() < 0.1 ? { quita: true } : null;
  if (sobra < 0) return null;
  const tiene = g.filter((q) => q !== p && d.manos[q]!.includes(quiero)), los2 = tiene.find((q) => le(q) >= 0), q = az() < tino ? los2 ?? (az() < 0.5 ? tiene[0] : undefined) : g.filter((x) => x !== p)[Math.floor(az() * (g.length - 1))];
  return q ? { da: le(q) >= 0 ? le(q) : sobra, a_quien: q } : null;
}
/** Lo que pide un pedido, sin importar en qué orden lo dijeron. */
const mismo = (pide: string) => pide.replace(/cajas? de /g, "").replace(/ de /g, " ").split(" y ").map((y) => y.trim()).sort().join("+");
/** Todas las respuestas que vale la pena probar en una ronda de taller. */
export function* respuestas(d: Datos): Generator<unknown> {
  const listas = function* (n: number[], a: number[] = []): Generator<number[]> { if (a.length === n.length) yield a; else for (let i = 0; i < n[a.length]; i++) yield* listas(n, [...a, i]); };
  switch (d.t) {
    case "calidad": yield d.piezas.flatMap((q, i) => (q.join() !== d.buena.join() ? [i] : [])); return;
    case "mezcla": yield d.hacer === null ? Math.min(...d.partes.map((q) => Math.floor(q.hay! / q.lleva))) * d.base : d.partes.map((q) => (q.lleva * d.hacer!) / d.base); return;
    case "caja": { let falta = d.da.reduce((a, b) => a + b, 0) - d.cuenta.reduce((a, b) => a + b.precio, 0); const r: number[] = []; for (const b of d.hay) while (falta >= b) { r.push(b); falta -= b; } yield r; return; }
    case "facturas": for (let i = 0; i < d.facturas.length; i++) yield i; return;
    case "escoge": yield* [0, 1, 2]; return;
    case "memoria": yield* listas(d.campos!.map((c) => c.opciones.length)); return;
    case "video": yield* listas([3, 3, 3]); return;
    case "ruta": for (const o of listas(d.paradas.map(() => d.paradas.length))) if (new Set(o).size === o.length) yield o; return;
    case "carga": for (let m = 0; m < 1 << d.cajas.length; m++) yield d.cajas.flatMap((_, i) => (m & (1 << i) ? [i] : [])); return;
    case "conteo": yield d.filas.flatMap((f, i) => (f.cajas * f.trae + f.sueltas !== f.sistema ? [i] : [])); return;
    case "pedir": for (let i = 0; i <= 600; i++) yield i; return;
    // Quien suma bien: lo que le dieron en la mano, menos lo que pagó en el camino.
    case "liquida": yield d.notas.reduce((q, y) => q + (y.como === "Efectivo" ? y.total : Number(y.como.match(/^Dejó \$([\d,]+)/)?.[1].replace(/,/g, "") ?? 0)), 0) - d.gastos.reduce((q, g) => q + g.monto, 0); return;
    case "repetidos": { const pares = d.pedidos.flatMap((a, i) => d.pedidos.flatMap((b, k) => (k > i && a.de === b.de && mismo(a.pide) === mismo(b.pide) ? [i] : []))); yield pares; return; }
  }
}
/** Una respuesta bien escrita y casi siempre equivocada. */
export function malaDe(d: Datos): unknown {
  switch (d.t) {
    case "calidad": case "carga": case "conteo": case "repetidos": return []; case "pedir": case "liquida": return 1; case "mezcla": return d.hacer === null ? 1 : [0, 0, 0]; case "caja": return [d.hay[0]]; case "facturas": return 0; case "escoge": return 1;
    case "memoria": return d.campos!.map(() => 0); case "ruta": return d.paradas.map((_, i) => i);
    case "video": return [...respuestas(d)].find((r) => (r as number[]).reduce((q, i, k) => q + d.partes[k].opciones[i].seg, 0) <= d.caben);
  }
}
/**
 * Lo que se hace hoy con un pendiente. `busca`: primero consigue lo que falta, preguntándole a quien lo pidió o pasándoselo a quien sí sabe.
 * `i`: con qué lo contesta. `null`: hoy no se puede.
 */
export function atiende(e: Semana, a: Asunto, p: Puesto, hay: readonly Puesto[], busca: boolean, i: 0 | 1 | 2, regresa = false): Accion | null {
  const s = e.asuntos![a.id], con = { a: "asunto", id: a.id } as const, puede = vista(e, p, T0).pendientes!.find((x) => x.id === a.id)!.puede;
  if (busca && a.falta && puede.preguntar) return { ...con, hace: "preguntar" };
  if (busca && a.toca && a.toca.p !== p && !s.sabe && puede.pasar && hay.includes(a.toca.p)) return { ...con, hace: "pasar", a_quien: a.toca.p };
  if (regresa && puede.regresar) return { ...con, hace: "regresar" };
  if (e.jugadores[p]!.horas >= a.opciones[i].horas) return { ...con, hace: "resolver", i };
  return s.vence === e.dia && puede.mas ? { ...con, hace: "mas" } : null;
}
/** Los pendientes que trae alguien y siguen abiertos. */
export const trae = (e: Semana, lista: readonly Asunto[] | undefined, p: Puesto) => (lista ?? []).filter((a) => e.asuntos?.[a.id]?.de === p && !e.asuntos[a.id].fin);
/** Las frases de un correo que trae lo que diga `trae` y se rellena con lo que no ayuda. */
export function frasesDe(t: Armado, trae: readonly boolean[]): number[] {
  const f = trae.flatMap((si, q) => (si ? [t.frases.findIndex(([, y]) => y === q)] : []));
  for (const que of ["paja", "mal"]) t.frases.forEach(([, y], i) => { if (y === que && f.length < 3) f.push(i); });
  return f;
}
export type Ojo = (j: Junta, p: Puesto, v: VistaJunta, ahora: number) => void;
/** Una junta completa: cada celular pregunta cada tres segundos, y su dueño tarda unos segundos en contestar. */
export function junta(id: string, g: Puesto[], semilla: number, x: { ojo?: Ojo; apagado?: (p: Puesto, t: number) => boolean; perfil?: (p: Puesto) => Partial<Perfil>; hasta?: number; lento?: number; de?: Origen } = {}) {
  const az = azar(semilla ^ 0x5bd1e995), toca = new Map(g.map((p) => [p, 0])); let j = arranca(id, g, semilla, T0, x.de), t = T0; const ev = [...(j.ev ?? [])];
  for (; t < T0 + (x.hasta ?? 90 * MIN) && j.etapa !== "fin"; t += SEG) for (const [i, p] of g.entries()) {
    if (!j.gente.includes(p) || x.apagado?.(p, t - T0) || (t / SEG + i) % 3) continue;
    const m = mirar(j, p, t); if (m.guardar) { j = { ...m.j, ev: undefined }; ev.push(...(m.j.ev ?? [])); }
    const v = verJunta(m.j, p, t, null); x.ojo?.(m.j, p, v, t);
    if (t < toca.get(p)!) continue;
    const q = turno(m.j, v, az, x.perfil?.(p)); if (!q) continue;
    const r = bien(jugar(j, p, q, t), `${id} ${p} ${JSON.stringify(q)}`);
    j = { ...r, ev: undefined }; ev.push(...(r.ev ?? [])); toca.set(p, t + (2 * SEG + az() * 9 * SEG) * (x.lento ?? 1));
  }
  return { j, t: t - T0, ev };
}
/** Una partida jugada con las reglas de verdad, de punta a punta: cómo termina y todo lo que se anota, tal como lo guarda el servidor. En el club, `w` 1 sigue después del viernes, y así. */
export function partida(g: Puesto[], semilla: number, de: (p: Puesto) => Partial<Perfil> = () => ({}), w = 0, empresa?: Negocio): { e: Semana; datos: Dato[] } {
  const az = azar(semilla * 7919 + w * 101 + 13), datos: Dato[] = [], es = (p: Puesto) => ({ ...NORMAL, ...de(p) }), si = (x: number) => az() < x;
  let e = nuevaSemana({ nombre: "Barrio Norte FC", color: "#00f2ff", ritmo: "guia", semilla: semilla + w, empresa });
  const guion = guionDe(e), o = origenDe(e);
  const guarda = (x: Semana) => { for (const y of x.ev ?? []) datos.push({ junta: null, ...y, dia: y.dia + 5 * w }); e = { ...x, ev: undefined }; }, haz = (p: Puesto, x: Accion) => { const r = actuar(e, p, x, T0); if (r.error) throw new Error(`${p} ${JSON.stringify(x)}: ${r.error}`); guarda(r.e); };
  for (const p of g) guarda(entrar(e, p, NOMBRES[p], `hash-${p}`).e);
  for (let d = 0; d < guion.dias; d++) {
    guarda(abrirDia(e, T0).e); const van = g.filter((p) => si(0.5 + es(p).cumple / 2)), cumplen = van.filter((p) => si(es(p).cumple));
    for (const p of van) haz(p, { a: "fichar", lugar: vista(e, p).yo.sinCasa || si(0.8) ? "oficina" : "casa" });
    for (const p of van) {
      const { escribe, arma, opciones } = guion.turnos[p][d].tarea, yo = es(p), antes = si(0.5), jefe = () => { if (e.jugadores[p]!.ping === "espera") haz(p, { a: "ping", r: guion.pings[d].injusto ? (si(yo.verdad) ? "mostrar" : "culpar") : e.jugadores[p]!.tarea.estado === "hecha" || !si(yo.verdad) ? "si" : "voy" }); };
      if (antes) jefe();
      if (cumplen.includes(p)) { if (arma) haz(p, { a: "arma", frases: frasesDe(arma, [si(yo.claro), si(yo.claro), si(yo.claro)]) }); else if (escribe) guarda(mandarEscrito(e, p, [si(yo.claro), si(yo.claro), si(yo.claro)]).e); else { const i = [0, 1, 2].map((k) => [az(), k]).sort((x, y) => x[0] - y[0]).map((x) => x[1]).find((k) => !pidePermiso(p, opciones![k]) && opciones![k].horas <= e.jugadores[p]!.horas)!; haz(p, { a: "tarea", i }); } }
      jefe(); const otro = van.find((q) => q !== p && !cumplen.includes(q)); if (otro && si(yo.coopera / 2) && e.jugadores[p]!.horas >= 2 && !e.jugadores[p]!.ayudo && !actuar(e, p, { a: "ayudar", a_quien: otro }, T0).error) haz(p, { a: "ayudar", a_quien: otro });
    }
    // Lo que solo hay en las historias de tres semanas: el taller, quien se asoma y, donde hay, Tiki Taka.
    for (const p of cumplen) {
      const w = guion.taller?.(p, d + 1), yo = es(p), j = () => e.jugadores[p]!, tiki = guion.tiki; if (!w) continue;
      // Lo que le pidieron con fecha: quien pregunta primero, atina más.
      for (const a of trae(e, guion.bandeja, p)) { const s = e.asuntos![a.id], sabe = !a.toca && !a.falta || !!s.sabe || a.toca?.p === p || (s.pregunto ?? e.dia) < e.dia, x = atiende(e, a, p, van, si(yo.pregunta), sabe && si(yo.tino) ? a.sirve : (Math.floor(az() * 3) as 0 | 1 | 2), si(0.5)); if (x) haz(p, x); }
      if (j().horas >= 2) { haz(p, { a: "taller", abre: true }); while (j().taller!.n < RONDAS) { const q = w.ronda(j().taller!.n); if (q.datos.t === "memoria" && !j().taller!.ya) haz(p, { a: "taller", ya: true }); else haz(p, { a: "taller", r: si(yo.tino) ? [...respuestas(q.datos)].find((r) => q.revisa(r)?.bien) : malaDe(q.datos) }); } }
      const v = vista(e, p, T0).visita, caben = v?.opciones.filter((o) => o.horas <= j().horas) ?? []; if (caben.length) haz(p, { a: "visita", i: caben[Math.floor(az() * caben.length)].i });
      if (tiki && j().horas >= 1 && si(0.35)) haz(p, { a: "ve" });
      if (tiki && j().horas >= 1 && si(0.4)) { const con = van.find((q) => q !== p && j().lugar === "oficina" && e.jugadores[q]!.lugar === "oficina" && !e.jugadores[q]!.listo); const que = LISTA_QUES[Math.floor(az() * LISTA_QUES.length)], quiere = si(yo.claro) ? "claro" : si(0.5) ? "exagerado" : "soso"; haz(p, { a: "publica", que, i: tiki.textos(p, d + 1)[que].findIndex((x) => x.como === quiere), ...(con && si(0.4) ? { con, codigo: e.jugadores[con]!.firma } : {}) }); }
      for (const x of e.tiki?.posts ?? []) if (x.dia === d + 1 && x.de !== p && x.con !== p && !x.gusta.includes(p) && si(yo.coopera)) haz(p, { a: "gusta", id: x.id });
      if (j().ping === "espera") haz(p, { a: "ping", r: guion.pings[d].injusto ? "mostrar" : "si" }); if (j().cacho === "espera") haz(p, { a: "ping", r: (si(yo.verdad) ? "perdon" : "nada") satisfies Excusa & keyof typeof CACHADO });
    }
    for (const a of guion.acuerdos) if (a.dia === d + 1 && !e.acuerdos[a.id].cerrado) {
      // En el club van todos a la única junta del día. En una empresa hay dos a la vez y cada quien va a la suya; si a alguien le toca solo, le hace compañía otra persona.
      const suyos = a.firman.filter((p) => van.includes(p)), x = [...suyos, ...van.filter((p) => !a.firman.includes(p))].slice(0, empresa ? Math.max(2, suyos.length) : 5); if (x.length < 2 || !suyos.length) continue;
      const r = junta(a.id, x, semilla * 9973 + (d + 5 * w) * 31 + a.id.length, { perfil: de, de: o }); datos.push(...r.ev.map((y) => ({ ...y, dia: d + 1 + 5 * w, junta: a.id }))); if (r.j.etapa === "fin") guarda(cerrarPorJunta(e, resultado(r.j), T0).e);
    }
    for (const p of cumplen) if (e.fase === "abierto" && !e.jugadores[p]!.listo) haz(p, { a: "reporte", contar: e.jugadores[p]!.hechos.flatMap((h, i) => (!h.delicado || si(es(p).verdad) ? [i] : [])), cambia: (Object.keys(CAMBIOS) as Cambia[])[Math.floor(az() * 6)], fue: (Object.keys(FUE) as Fue[])[Math.floor(az() * 4)] });
    if (e.fase === "abierto") guarda(cerrarDia(e, T0));
  }
  return { e, datos };
}
export const semana = (...x: Parameters<typeof partida>): Dato[] => partida(...x).datos;
/** Una persona inventada que acierta `q` de cada vez (`q2` en la segunda mitad), sin jugar de verdad: para probar con miles qué tan seguido se equivoca el resultado. */
export function inventa(q: number, semanas: number, az: () => number, q2 = q): Dato[] {
  const o: Dato[] = [], si = (x: number) => az() < x;
  for (let dia = 1; dia <= semanas * 5; dia++) {
    const d = (dia - 1) % 5, x = dia > semanas * 2.5 ? q2 : q, j = ["una-cosa", "boletos", "karla", "no-alcanza", "cometa"][d], pon = (tipo: string, dato: Dato["dato"], junta: string | null = null) => o.push({ dia, junta, puesto: "finanzas", tipo, dato }), rondas = (n: number, f: () => Dato["dato"]) => { for (let i = 0; i < n; i++) pon("ronda", f(), j); };
    if (d !== 1) pon("carta", { que: si(x) ? "todo" : si(0.5) ? "parte" : "nada", clase: "dato", despues: false }, j);
    pon("duele", { acerto: si(x) }, j); pon("cara", { se_ofrecio: si(x) }, j);
    if (d === 0) rondas(8, () => ({ juego: "infiltrado", acerto: si(x) })); if (d === 1) rondas(8, () => ({ juego: "orden", gano: si(x), fallas: 0 })); if (d === 2) rondas(10, () => ({ juego: "cuanto", ojo_falla: si(x) ? 10 : 90, a_la_primera: si(x), acerto: true }));
    if (d === 3) rondas(10, () => ({ juego: "comun", puso: si(x) ? 10 : 0 })); if (d === 4) rondas(6, () => ({ juego: "fuerte", gano: si(x), errores: 0 }));
    pon("jefe", { respuesta: "voy", cierto: si(x) }); if (d % 2) pon("reporte", { delicados: 1, contados: si(x) ? 1 : 0 });
    if (d === 3) pon("correo", { uno: si(x), dos: si(x), tres: si(x), reviso: "ia" });
    // Dos pendientes con fecha por semana, como en la distribuidora: si lo contesta a tiempo y, entonces, si consiguió lo que faltaba.
    if (d % 2) { const cual = `pide-${dia}`, busco = si(x); pon("asunto", si(x) ? { cual, hizo: "resolvio", sirve: busco, busco, pidio_tiempo: false } : { cual, hizo: "vencio", pidio_tiempo: false }); }
    pon("dia", { llego: true, termino: si(x), entrego: si(x) });
  }
  return o;
}
