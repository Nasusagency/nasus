/**
 * Nasus Criterio · una sesión: de una a ocho personas, cada una con su aparato, y alguien que modera. Deciden a solas, lo discuten, llega
 * algo nuevo y deciden otra vez; al final ven mil futuros o, si el caso es real, lo que pasó. No lleva IA: quien escucha y evalúa es una
 * persona. Los momentos los abre quien modera; dentro de cada uno, cada quien va a su paso.
 *
 * `vista` es lo único que sale hacia quien participa. Nunca trae lo que todavía no toca ni lo que escribió alguien más: en el debate se
 * sabe qué escogió cada quien y qué le pesó, y las razones se cuentan de viva voz. Puro; solo servidor, porque trae las respuestas.
 */
import { dado, revuelve, suma } from "@/lib/academia/azar";
import { LISTA_CLASES, MOMENTOS, nombreDe, type Caso, type Clase, type Llamada, type Momento } from "./caso";
import { casoDe, MODELOS } from "./casos";
import { APORTES, CABEN, dice, esSeguro, LARGO, LISTA_APORTES, PASOS_PLAN, texto, VOLVERIA, type Aporte, type Seguro, type Volveria } from "./comun";
import type { Plan } from "./futuros";
import { CRITERIOS, esCriterio, faltan, juntar, type Criterio, type Evaluacion, type Nivel } from "./rubrica";

/** Pantallas que cada quien cierra cuando acaba de leer. */
export type Cierra = "papeles" | "sabes" | "llamadas" | "nuevos" | "mil";
export type Persona = {
  id: string; nombre: string; /** Huella de la llave de su aparato. Vacía = quien modera soltó su lugar y puede volver a entrar. */ llave: string;
  cerro: Partial<Record<Cierra, true>>; sabes: Record<string, Clase>; llamo: string[];
  decide?: { opcion: string; pesa: string[]; razon: string; cuesta: string; cambiaria: string; seguro: Seguro };
  oyo?: { de: string; que: string };
  otra?: { opcion: string; razon: string; seguro: Seguro }; ajustes?: Record<string, string>;
  plan?: { pasos: { que: string; quien: number; cuando: number }[]; alarma: string; entonces: string }; correo?: string;
  /** De quién era el correo al que le creería. No se le dice. */ cree?: string;
  piensa?: { volveria: Volveria; porque: string; lleva: string }; nuevo?: { opcion: string; pregunta: string; porque: string };
};
export type Sesion = {
  caso: string; edicion: number; nombre: string; semilla: number; momento: Momento; /** Cuándo se abrió este momento. */ desde: number; /** Cuándo se acaba el último minuto, si ya se avisó. */ ultimo?: number;
  cuenta: number; personas: Persona[]; parejas: string[][]; defiende?: { quien: string; opcion: string };
  aportes: { quien: string; que: Aporte; en: number }[]; numero?: number; evaluaciones: Record<string, Evaluacion[]>;
};
export type Paso = { e: Sesion; error?: string };
type Datos = Record<string, unknown>;

export const nuevaSesion = (x: { nombre: unknown; caso: string; semilla: number }, ahora: number): Sesion => ({
  caso: x.caso, edicion: casoDe(x.caso).edicion, nombre: texto(x.nombre, 40) || casoDe(x.caso).titulo, semilla: x.semilla, momento: "sala", desde: ahora, cuenta: 0, personas: [], parejas: [], aportes: [], evaluaciones: {},
});
const real = (c: Caso) => c.origen.tipo === "real";
const ya = (e: Sesion, m: Momento) => MOMENTOS.indexOf(e.momento) >= MOMENTOS.indexOf(m);
const deId = (e: Sesion, id: string) => e.personas.find((p) => p.id === id);
const nombreOpcion = (c: Caso, id: string | undefined) => c.opciones.find((o) => o.id === id)?.nombre ?? null;
const veces = (e: Sesion, id: string, que: Aporte) => e.aportes.filter((a) => a.quien === id && a.que === que).length;
/** Lo que alguien preguntó y nadie más: si no lo cuenta, el grupo no lo sabe. */
const solo = (e: Sesion, c: Caso, p: Persona) => c.llamadas.filter((l) => p.llamo.includes(l.id) && e.personas.every((q) => q === p || !q.llamo.includes(l.id)));
const nadie = (e: Sesion, c: Caso) => c.llamadas.filter((l) => e.personas.every((q) => !q.llamo.includes(l.id)));

/** Los correos de los demás, sin nombre y revueltos. La clave no dice de quién es. */
const correosPara = (e: Sesion, p: Persona) => revuelve(dado(e.semilla, `correos_${p.id}`), e.personas.filter((q) => q !== p && q.correo)).map((q) => ({ id: q.id, k: suma(`${e.semilla}:${p.id}:${q.id}`).toString(36), texto: q.correo! }));
/** El plan completo, listo para calcular. Sin las preguntas cerradas no hay qué calcular. */
const planDe = (p: Persona): Plan | null => { const opcion = (p.otra ?? p.decide)?.opcion; return opcion && p.ajustes ? { opcion, ...p.ajustes } as Plan : null; };

/** Por dónde va cada quien. «listo» = ya hizo todo lo de este momento. */
export function pasoDe(e: Sesion, p: Persona): string {
  const c = casoDe(e.caso);
  switch (e.momento) {
    case "sala": return "espera";
    case "decide": return !p.cerro.papeles ? "papeles" : !p.cerro.sabes ? "sabes" : !p.cerro.llamadas ? "llamadas" : p.decide ? "listo" : "decide";
    case "debate": return p.oyo ? "listo" : "debate";
    case "cambia": return !p.cerro.nuevos ? "nuevos" : !p.otra ? "otra" : !p.ajustes && c.ajustes.length ? "ajustes" : !p.plan ? "plan" : p.correo ? "listo" : "correo";
    case "futuros": return p.cree === undefined && correosPara(e, p).length > 1 ? "cree" : !p.cerro.mil ? "mil" : !p.piensa ? "piensa" : p.nuevo ? "listo" : "nuevo";
    case "cierre": return "hoja";
  }
}

/** `id`: alguien que ya estaba y a quien se le soltó su lugar. */
export function entrar(previo: Sesion, x: { nombre?: unknown; id?: unknown }, llave: string): Paso & { id?: string } {
  const e = structuredClone(previo), no = (error: string) => ({ e: previo, error });
  if (x.id !== undefined) { const p = e.personas.find((q) => q.id === x.id && !q.llave); if (!p) return no("Ese lugar ya está ocupado."); p.llave = llave; return { e, id: p.id }; }
  if (ya(e, "debate")) return no("Ya están debatiendo. A la mitad no se puede entrar.");
  const nombre = texto(x.nombre, LARGO.nombre);
  if (!/\p{L}/u.test(nombre)) return no("Escribe tu nombre o un apodo.");
  if (e.personas.length >= CABEN) return no(`Ya son ${CABEN}. No caben más.`);
  if (e.personas.some((q) => q.nombre.toLowerCase() === nombre.toLowerCase())) return no("Ya hay alguien con ese nombre. Agrégale algo al tuyo.");
  const id = `p${++e.cuenta}`; e.personas.push({ id, nombre, llave, cerro: {}, sabes: {}, llamo: [] });
  return { e, id };
}

/** Lo que hace quien participa. Cada cosa solo cabe en su momento: después ya sabría algo que no sabía al decidir. */
export function actuar(previo: Sesion, id: string, x: Datos): Paso {
  const e = structuredClone(previo), p = deId(e, id), c = casoDe(e.caso), no = (error: string): Paso => ({ e: previo, error });
  if (!p) return no("Ya no estás en esta sesión.");
  const en = (m: Momento) => e.momento === m, tarde = () => no("Ese momento ya pasó."), opcion = c.opciones.some((o) => o.id === x.opcion) ? x.opcion as string : null;
  switch (x.a) {
    case "cierra": {
      const q = x.que as Cierra, m = ({ papeles: "decide", sabes: "decide", llamadas: "decide", nuevos: "cambia", mil: "futuros" } as const)[q];
      if (!m) return no("No se entendió."); if (!en(m)) return tarde();
      if (q === "sabes" && c.sabes.some((s) => !p.sabes[s.id])) return no("Te falta alguna por contestar.");
      p.cerro[q] = true; return { e };
    }
    case "sabe": {
      if (!en("decide")) return tarde();
      if (!c.sabes.some((s) => s.id === x.id) || !LISTA_CLASES.includes(x.clase as Clase)) return no("No se entendió.");
      if (p.sabes[x.id as string]) return no("Esa ya la contestaste.");
      p.sabes[x.id as string] = x.clase as Clase; return { e };
    }
    case "llama": {
      if (!en("decide")) return tarde();
      if (!c.llamadas.some((l) => l.id === x.id)) return no("No se entendió.");
      if (p.cerro.llamadas || p.decide) return no("Ya dejaste de llamar."); if (p.llamo.includes(x.id as string)) return no("Ya le preguntaste eso.");
      if (p.llamo.length >= c.alcanza) return no("Ya no te da tiempo de llamar a nadie más.");
      p.llamo.push(x.id as string); return { e };
    }
    case "decide": {
      if (!en("decide")) return tarde();
      const pesa = Array.isArray(x.pesa) ? c.pesan.filter((q) => (x.pesa as unknown[]).includes(q)).slice(0, 2) : [], razon = texto(x.razon, LARGO.razon, true), cuesta = texto(x.cuesta, LARGO.cuesta), cambiaria = texto(x.cambiaria, LARGO.cambiaria);
      if (!opcion) return no("Escoge qué sale el jueves."); if (!pesa.length) return no("Escoge qué pesó más.");
      if (!dice(razon)) return no("Escribe por qué lo escogiste."); if (!dice(cuesta)) return no("Escribe qué se pierde con esa decisión."); if (!dice(cambiaria)) return no("Escribe qué te haría cambiar de opinión."); if (!esSeguro(x.seguro)) return no("Di qué tanto confías en tu decisión.");
      p.decide = { opcion, pesa, razon, cuesta, cambiaria, seguro: x.seguro }; p.cerro.papeles = p.cerro.sabes = p.cerro.llamadas = true; return { e };
    }
    case "oyo": {
      if (!en("debate")) return tarde();
      const que = texto(x.que, LARGO.oyo), de = x.de === "modera" ? "modera" : e.personas.find((q) => q.id === x.de && q !== p)?.id;
      if (!de) return no("Di quién lo dijo."); if (!dice(que)) return no("Escribe qué dijo.");
      p.oyo = { de, que }; return { e };
    }
    case "otra": {
      if (!en("cambia")) return tarde();
      const razon = texto(x.razon, LARGO.razon, true);
      if (!opcion) return no("Escoge una opción."); if (!dice(razon)) return no("Escribe por qué cambias o por qué no."); if (!esSeguro(x.seguro)) return no("Di qué tanto confías en tu decisión.");
      p.otra = { opcion, razon, seguro: x.seguro }; p.cerro.nuevos = true; return { e };
    }
    case "ajustes": {
      if (!en("cambia")) return tarde();
      const r: Record<string, string> = {};
      for (const a of c.ajustes) { const v = (x.ajustes as Datos | undefined)?.[a.id]; if (!a.opciones.some((o) => o.id === v)) return no("Te falta contestar una."); r[a.id] = v as string; }
      p.ajustes = r; return { e };
    }
    case "plan": {
      if (!en("cambia")) return tarde();
      const cabe = (n: unknown, l: readonly string[]): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < l.length;
      const pasos = (Array.isArray(x.pasos) ? x.pasos : []).slice(0, PASOS_PLAN.max).map((y: Datos) => ({ que: texto(y?.que, LARGO.paso), quien: y?.quien, cuando: y?.cuando })).filter((y) => y.que), alarma = texto(x.alarma, LARGO.alarma), entonces = texto(x.entonces, LARGO.alarma);
      if (pasos.length < PASOS_PLAN.min) return no(`Escribe al menos ${PASOS_PLAN.min} pasos.`);
      const bien = pasos.flatMap((y) => (dice(y.que) && cabe(y.quien, c.equipo) && cabe(y.cuando, c.plazos) ? [{ que: y.que, quien: y.quien, cuando: y.cuando }] : []));
      if (bien.length < pasos.length) return no("A un paso le falta qué, quién o cuándo."); if (!dice(alarma)) return no("Escribe cómo te vas a dar cuenta de que va mal."); if (!dice(entonces)) return no("Escribe qué haces si pasa.");
      p.plan = { pasos: bien, alarma, entonces }; return { e };
    }
    case "correo": {
      if (!en("cambia")) return tarde();
      const t = texto(x.texto, LARGO.correo, true); if (!dice(t)) return no("Escribe el correo."); p.correo = t; return { e };
    }
    case "cree": {
      if (!en("futuros")) return tarde();
      const q = correosPara(e, p).find((y) => y.k === x.k); if (!q) return no("Escoge uno."); if (p.cree) return no("Ya escogiste."); p.cree = q.id; return { e };
    }
    case "piensa": {
      if (!en("futuros")) return tarde();
      const porque = texto(x.porque, LARGO.piensa, true), lleva = texto(x.lleva, LARGO.piensa, true);
      if (typeof x.volveria !== "string" || !Object.hasOwn(VOLVERIA, x.volveria)) return no("Di si volverías a decidir lo mismo."); if (!dice(porque)) return no("Escribe por qué."); if (!dice(lleva)) return no("Escribe qué te llevas.");
      p.piensa = { volveria: x.volveria as Volveria, porque, lleva }; return { e };
    }
    case "nuevo": {
      if (!en("futuros")) return tarde();
      const pregunta = texto(x.pregunta, LARGO.pregunta), porque = texto(x.porque, LARGO.piensa, true);
      if (!c.nuevo.opciones.some((o) => o.id === x.opcion)) return no("Escoge qué le dirías."); if (!dice(pregunta)) return no("Escribe qué preguntarías primero."); if (!dice(porque)) return no("Escribe por qué.");
      p.nuevo = { opcion: x.opcion as string, pregunta, porque }; return { e };
    }
  }
  return no("No se entendió.");
}

/**
 * Parejas de quienes escogieron distinto, siempre que se pueda: se toma una persona de cada uno de los dos montones más grandes. Si sobra
 * alguien, se suma a una pareja donde haya otra postura. Quien no alcanzó a decidir escucha a una pareja.
 */
export function emparejar(e: Pick<Sesion, "semilla" | "personas">): string[][] {
  const voto = new Map(e.personas.map((p) => [p.id, p.decide?.opcion ?? ""])), orden = revuelve(dado(e.semilla, "parejas"), e.personas).map((p) => p.id);
  const montones = [...new Set(voto.values())].filter(Boolean).map((o) => orden.filter((id) => voto.get(id) === o)), pares: string[][] = [];
  const suma3 = (id: string) => { const libres = pares.filter((g) => g.length < 3), g = libres.find((y) => y.some((q) => voto.get(q) && voto.get(q) !== voto.get(id))) ?? libres[0]; if (g) g.push(id); else pares.push([id]); };
  for (;;) {
    montones.sort((a, b) => b.length - a.length); const [a, b] = montones; if (!a?.length) break;
    if (b?.length) pares.push([a.pop()!, b.pop()!]); else if (a.length > 1) pares.push([a.pop()!, a.pop()!]); else suma3(a.pop()!);
  }
  for (const id of orden) if (!voto.get(id)) suma3(id);
  return sinSolos(pares);
}
/** Nadie se queda a solas si hay con quién: se suma a una pareja o, si todas son de tres, se lleva a alguien. */
function sinSolos(grupos: string[][]): string[][] {
  const g = grupos.filter((x) => x.length).map((x) => [...x]);
  for (;;) {
    const k = g.findIndex((x) => x.length === 1); if (k < 0 || g.length < 2) return g;
    const [a] = g.splice(k, 1), otro = g.find((x) => x.length < 3); if (otro) otro.push(a[0]); else g.push([a[0], g[0].pop()!]);
  }
}
/** Si todos escogieron lo mismo, a alguien le toca defender otra cosa: sin eso no hay debate. */
function aQuienLeToca(e: Sesion, c: Caso): Sesion["defiende"] {
  const con = e.personas.filter((p) => p.decide), o = con[0]?.decide!.opcion;
  return con.length > 1 && con.every((p) => p.decide!.opcion === o) ? { quien: revuelve(dado(e.semilla, "defiende"), con)[0].id, opcion: c.opciones.find((x) => x.id === o)!.contraria } : undefined;
}

/** Lo que hace quien modera. */
export function moderar(previo: Sesion, x: Datos, ahora: number): Paso {
  const e = structuredClone(previo), c = casoDe(e.caso), no = (error: string): Paso => ({ e: previo, error }), p = typeof x.quien === "string" ? deId(e, x.quien) : undefined;
  if (x.a === "momento") {
    const i = MOMENTOS.indexOf(e.momento), k = MOMENTOS.indexOf(x.m as Momento);
    if (k < 0 || Math.abs(k - i) !== 1) return no("Se pasa de uno en uno.");
    if (k === 1 && i === 0 && !e.personas.length) return no("Todavía no entra nadie."); if (k === 2 && i === 1 && !e.personas.some((q) => q.decide)) return no("Todavía no decide nadie.");
    e.momento = MOMENTOS[k]; e.desde = ahora; delete e.ultimo;
    if (e.momento === "debate" && i < k && !e.parejas.length) { e.parejas = emparejar(e); const d = aQuienLeToca(e, c); if (d) e.defiende = d; }
    return { e };
  }
  if (x.a === "minuto") { e.ultimo = ahora + 60_000; return { e }; }
  if (x.a === "numero") { if (!ya(e, "futuros") || !MODELOS[e.caso]) return no("Todavía no es momento."); e.numero = Math.floor(dado(e.semilla ^ Math.floor(ahora), "numero")() * MODELOS[e.caso].MIL); return { e }; }
  if (!p) return no("Esa persona ya no está.");
  if (x.a === "aporte") {
    if (!LISTA_APORTES.includes(x.que as Aporte)) return no("No se entendió."); if (e.momento === "sala" || e.momento === "decide") return no("Todavía no empieza el debate.");
    if (x.quita === true) { const k = e.aportes.findLastIndex((a) => a.quien === p.id && a.que === x.que); if (k >= 0) e.aportes.splice(k, 1); } else if (e.aportes.length < 400) e.aportes.push({ quien: p.id, que: x.que as Aporte, en: ahora });
    return { e };
  }
  if (x.a === "soltar") { p.llave = ""; return { e }; }
  if (x.a === "quitar") {
    // Se va con todo lo suyo. Si deja a alguien sin pareja, esa persona se suma a otra.
    e.personas = e.personas.filter((q) => q !== p); e.aportes = e.aportes.filter((a) => a.quien !== p.id); delete e.evaluaciones[p.id]; if (e.defiende?.quien === p.id) delete e.defiende;
    for (const q of e.personas) { if (q.cree === p.id) delete q.cree; if (q.oyo?.de === p.id) q.oyo.de = ""; }
    e.parejas = sinSolos(e.parejas.map((g) => g.filter((q) => q !== p.id))); return { e };
  }
  const quien = texto(x.evalua, LARGO.nombre), lista = (e.evaluaciones[p.id] ??= []); let ev = lista.find((y) => y.quien.toLowerCase() === quien.toLowerCase());
  if (x.a === "reabrir") { if (!ev) return no("No se entendió."); delete ev.cerrada; return { e }; }
  if (x.a === "evaluar") {
    if (!ya(e, "cierre")) return no("Se evalúa al terminar."); if (!/\p{L}{2}/u.test(quien)) return no("Escribe quién evalúa.");
    if (!ev) { if (lista.length > 1) return no("Ya la evaluaron dos personas."); lista.push(ev = { quien, notas: {}, comentario: "" }); }
    if (ev.cerrada) return no("Esa evaluación ya está cerrada.");
    const hay = evidencias(e, p.id);
    for (const [k, v] of Object.entries((x.notas ?? {}) as Datos)) {
      if (!esCriterio(k) || !v || typeof v !== "object") return no("No se entendió.");
      const n = v as Datos, nivel = n.nivel === null ? null : [0, 1, 2, 3].includes(n.nivel as number) ? n.nivel as Nivel : undefined; if (nivel === undefined) return no("No se entendió.");
      ev.notas[k] = { nivel, con: hay[k].filter((y) => Array.isArray(n.con) && n.con.includes(y.id)).map((y) => y.id), dice: texto(n.dice, LARGO.nota, true) };
    }
    if (x.comentario !== undefined) ev.comentario = texto(x.comentario, LARGO.nota, true);
    if (x.cerrar === true) { const f = faltan(ev); if (f.length) return { e: previo, error: `Falta el nivel o en qué te basas: ${CRITERIOS.filter((y) => f.includes(y.id)).map((y) => y.nombre).join(", ")}.` }; ev.cerrada = ahora; }
    return { e };
  }
  return no("No se entendió.");
}

// ── Lo que se ve ─────────────────────────────────────────────────────────

const ficha = ({ id, a, cargo, pregunta, contesta }: Llamada) => ({ id, a, cargo, pregunta, contesta });
const eligieron = (e: Sesion, c: Caso) => c.opciones.map((o) => ({ id: o.id, nombre: o.nombre, quienes: e.personas.filter((q) => q.decide?.opcion === o.id).map((q) => ({ id: q.id, nombre: q.nombre, pesa: q.decide!.pesa })) }));
const mismos = (e: Sesion, c: Caso) => { const m = MODELOS[e.caso], n = e.numero; return m && n !== undefined ? e.personas.flatMap((q) => { const plan = planDe(q); if (!plan) return []; const f = m.futuro(n, plan); return [{ id: q.id, nombre: q.nombre, opcion: nombreOpcion(c, plan.opcion)!, como: m.comoSalio(f), dice: m.contarlo(f) }]; }) : []; };
/** Solo el fondo del caso: sin objeciones, ni qué clase es cada afirmación, ni lo que contestaría quien no fue llamado. */
const portada = (c: Caso) => ({ titulo: c.titulo, linea: c.linea, dibujo: c.dibujo, real: real(c) });

/** La cuenta de un plan junto a las demás opciones con lo mismo de todo lo otro. */
function filas(e: Sesion, c: Caso, plan: Plan) { const m = MODELOS[e.caso], t = m.tabla(); return c.opciones.map((o) => ({ id: o.id, nombre: o.nombre, mia: o.id === plan.opcion, cuenta: t[m.claveDe({ ...plan, opcion: o.id } as Plan)] })); }

/** Todo lo que hizo una persona, con lo que pasó alrededor. En este nivel, quien participa lo ve completo. */
export function hoja(e: Sesion, id: string) {
  const c = casoDe(e.caso), p = deId(e, id)!, n = (q: string) => (q === "modera" ? "Quien modera" : deId(e, q)?.nombre ?? "Alguien que ya no está"), grupo = e.parejas.find((g) => g.includes(id)) ?? [], plan = planDe(p), votos = e.personas.filter((q) => q !== p && q.cree);
  return {
    nombre: p.nombre, sesion: e.nombre, cuando: e.desde, caso: portada(c), origen: c.origen,
    primera: p.decide ? { ...p.decide, opcion: nombreOpcion(c, p.decide.opcion)! } : null,
    sabes: c.sabes.map((s) => ({ id: s.id, texto: s.texto, mia: p.sabes[s.id] ?? null, clase: s.clase, porque: s.porque })),
    llamo: c.llamadas.filter((l) => p.llamo.includes(l.id)).map(ficha), solo: e.personas.length > 1 ? solo(e, c, p).map((l) => l.id) : [], noSupo: c.llamadas.filter((l) => !p.llamo.includes(l.id)).map((l) => ({ ...ficha(l), quienes: e.personas.filter((q) => q.llamo.includes(l.id)).map((q) => q.nombre) })),
    debate: { con: grupo.filter((q) => q !== id).map(n), oyo: p.oyo ? { de: p.oyo.de ? n(p.oyo.de) : n(""), que: p.oyo.que } : null, aportes: LISTA_APORTES.flatMap((k) => { const v = veces(e, id, k); return v ? [{ id: k, dice: APORTES[k], veces: v }] : []; }) },
    segunda: p.otra ? { ...p.otra, opcion: nombreOpcion(c, p.otra.opcion)!, cambio: !!p.decide && p.decide.opcion !== p.otra.opcion } : null,
    ajustes: p.ajustes ? c.ajustes.map((a) => ({ id: a.id, pregunta: a.pregunta, dice: a.opciones.find((o) => o.id === p.ajustes![a.id])!.texto })) : [],
    plan: p.plan ? { ...p.plan, pasos: p.plan.pasos.map((x) => ({ que: x.que, quien: c.equipo[x.quien], cuando: c.plazos[x.cuando] })) } : null,
    correo: p.correo ?? null, creyeron: p.correo && votos.length > 1 ? { si: votos.filter((q) => q.cree === id).length, de: votos.length } : null,
    futuros: plan && MODELOS[e.caso] ? { filas: filas(e, c, plan), metricas: MODELOS[e.caso].METRICAS } : null, historia: c.cierre.tipo === "historia" ? c.cierre.cuerpo : null,
    piensa: p.piensa ? { ...p.piensa, volveria: VOLVERIA[p.piensa.volveria] } : null,
    nuevo: p.nuevo ? { titulo: c.nuevo.titulo, dice: c.nuevo.opciones.find((o) => o.id === p.nuevo!.opcion)!.texto, pregunta: p.nuevo.pregunta, porque: p.nuevo.porque, fijate: c.nuevo.fijate } : null,
    evaluacion: juntar(e.evaluaciones[id] ?? []), comentarios: (e.evaluaciones[id] ?? []).filter((x) => x.cerrada && x.comentario).map((x) => ({ quien: x.quien, dice: x.comentario })), evaluo: (e.evaluaciones[id] ?? []).filter((x) => x.cerrada).map((x) => x.quien),
  };
}
export type HojaDe = ReturnType<typeof hoja>;

/** En qué se puede basar quien evalúa cada criterio. Lo junta el sistema; lo juzga una persona. */
export function evidencias(e: Sesion, id: string): Record<Criterio, { id: string; que: string; dice: string }[]> {
  const h = hoja(e, id), v = (k: string, que: string, t: string | null | undefined) => (t ? [{ id: k, que, dice: t }] : []), a = (k: Aporte) => h.debate.aportes.filter((x) => x.id === k).map((x) => ({ id: `aporte_${k}`, que: "En el debate", dice: x.veces > 1 ? `${x.dice}, ${x.veces} veces` : x.dice }));
  const dichas = h.sabes.filter((s) => s.mia), razon = v("razon", "Por qué lo escogió", h.primera?.razon), cuesta = v("cuesta", "Qué se pierde, según dijo", h.primera?.cuesta), aj = (k: string) => h.ajustes.filter((x) => x.id === k).flatMap((x) => v(`ajuste_${k}`, x.pregunta, x.dice));
  return {
    diagnostico: [...razon, ...v("sabes", "Qué tan firme es cada cosa", dichas.length ? `${dichas.filter((s) => s.mia === s.clase).length} de ${h.sabes.length} como en el caso` : null), ...v("llamo", "A quién le llamó", h.llamo.map((l) => `${l.a}: ${l.pregunta}`).join("\n")), ...a("dato")],
    alternativas: [...razon, ...cuesta, ...v("cambiaria", "Qué le haría cambiar de opinión", h.primera?.cambiaria), ...a("costo")],
    etica: [...cuesta, ...aj("avisar"), ...v("correo", "El correo que escribió", h.correo)],
    escucha: [...v("oyo", "Lo mejor que oyó de alguien que piensa distinto", h.debate.oyo && `${h.debate.oyo.de}: ${h.debate.oyo.que}`), ...a("explica"), ...a("usa")],
    colabora: [...v("solo", "Lo que solo esa persona sabía", h.llamo.filter((l) => h.solo.includes(l.id)).map((l) => `${l.a}: ${l.contesta}`).join("\n")), ...a("dato"), ...a("pregunta"), ...a("puente")],
    ejecuta: [...v("pasos", "Su plan", h.plan?.pasos.map((x) => `${x.que}. ${x.quien}. ${x.cuando}.`).join("\n")), ...v("alarma", "Su señal de alarma", h.plan && `${h.plan.alarma} ${h.plan.entonces}`), ...h.ajustes.filter((x) => x.id !== "avisar").flatMap((x) => v(`ajuste_${x.id}`, x.pregunta, x.dice))],
    adapta: [...v("otra", h.segunda?.cambio ? "Por qué cambió de opción" : "Por qué se quedó con la misma", h.segunda?.razon), ...v("nuevo", h.nuevo?.titulo ?? "", h.nuevo && `${h.nuevo.dice}. ${h.nuevo.pregunta} ${h.nuevo.porque}`), ...v("piensa", "Lo que se lleva", h.piensa?.lleva)],
  };
}

/** Lo que recibe cada quien. */
export function vista(e: Sesion, id: string, ahora: number) {
  const c = casoDe(e.caso), p = deId(e, id)!, m = MODELOS[e.caso], grupo = e.parejas.find((g) => g.includes(id)) ?? [id], sigue = grupo.length > 1 ? deId(e, grupo[(grupo.indexOf(id) + 1) % grupo.length]) : undefined, plan = planDe(p), correos = ya(e, "futuros") ? correosPara(e, p) : [];
  return {
    nombre: e.nombre, momento: e.momento, paso: pasoDe(e, p), desde: e.desde, minutos: c.guion[e.momento].minutos, ultimo: e.ultimo ?? null, ahora,
    momentos: MOMENTOS.map((k) => ({ id: k, nombre: nombreDe(k, real(c)) })), yo: { id, nombre: p.nombre }, gente: e.personas.map((q) => ({ id: q.id, nombre: q.nombre, listo: !!q.llave && ["listo", "hoja"].includes(pasoDe(e, q)) })),
    portada: portada(c),
    caso: ya(e, "decide") ? { cuando: c.cuando, eres: c.eres, limite: c.limite, pregunta: c.pregunta, papeles: c.papeles, alcanza: c.alcanza, pesan: c.pesan, opciones: c.opciones.map((o) => ({ id: o.id, nombre: o.nombre, dice: o.dice })) } : null,
    sabes: ya(e, "decide") ? c.sabes.map((s) => ({ id: s.id, texto: s.texto, mia: p.sabes[s.id] ?? null, ...(p.sabes[s.id] ? { clase: s.clase, porque: s.porque } : {}) })) : [],
    llamadas: ya(e, "decide") ? c.llamadas.map((l) => ({ id: l.id, a: l.a, cargo: l.cargo, pregunta: l.pregunta, contesta: p.llamo.includes(l.id) ? l.contesta : null })) : [],
    mio: { decide: p.decide ?? null, oyo: p.oyo ?? null, otra: p.otra ?? null, ajustes: p.ajustes ?? null, plan: p.plan ?? null, correo: p.correo ?? null, piensa: p.piensa ?? null, nuevo: p.nuevo ?? null },
    debate: ya(e, "debate") ? {
      eligieron: eligieron(e, c), faltaron: e.personas.filter((q) => !q.decide).map((q) => q.nombre), con: grupo.filter((q) => q !== id).map((q) => deId(e, q)!.nombre), explicas: sigue ? { nombre: sigue.nombre, opcion: nombreOpcion(c, sigue.decide?.opcion) } : null,
      defiende: e.defiende ? { nombre: deId(e, e.defiende.quien)?.nombre ?? "", opcion: nombreOpcion(c, e.defiende.opcion)!, yo: e.defiende.quien === id } : null, solo: solo(e, c, p).map(ficha),
    } : null,
    cambio: ya(e, "cambia") ? { ...c.cambio, ajustes: c.ajustes, equipo: c.equipo, plazos: c.plazos, correo: c.correo } : null,
    futuros: ya(e, "futuros") ? {
      correos: p.cree === undefined && correos.length > 1 ? correos.map(({ k, texto: t }) => ({ k, texto: t })) : [],
      mil: m && c.cierre.tipo === "modelo" ? { reglas: c.cierre.reglas, como: m.COMO, metricas: m.METRICAS, tabla: m.tabla(), ajustes: c.ajustes, plan, todos: plan ? Array.from({ length: m.MIL }, (_, i) => m.comoSalio(m.futuro(i, plan))[0]).join("") : null, numero: e.numero ?? null, mismos: mismos(e, c) } : null,
      historia: c.cierre.tipo === "historia" ? { cuerpo: c.cierre.cuerpo, fuentes: c.origen.tipo === "real" ? c.origen.fuentes : [] } : null,
      nuevo: { titulo: c.nuevo.titulo, dibujo: c.nuevo.dibujo, cuerpo: c.nuevo.cuerpo, opciones: c.nuevo.opciones },
    } : null,
    hoja: ya(e, "cierre") ? hoja(e, id) : null,
  };
}
export type Vista = ReturnType<typeof vista>;

/** Un futuro cualquiera con el plan de esa persona. */
export function verFuturo(e: Sesion, id: string, n: number) {
  const m = MODELOS[e.caso], p = deId(e, id), plan = p && planDe(p); if (!m || !plan || !ya(e, "futuros") || !Number.isInteger(n) || n < 0 || n >= m.MIL) return null;
  const f = m.futuro(n, plan); return { n, como: m.comoSalio(f), dice: m.contarlo(f) };
}
/** Lo que se sabe antes de entrar. */
export const puerta = (e: Sesion) => ({ nombre: e.nombre, portada: portada(casoDe(e.caso)), abierta: !ya(e, "debate") && e.personas.length < CABEN, sueltos: e.personas.filter((p) => !p.llave).map((p) => ({ id: p.id, nombre: p.nombre })) });
export type Puerta = ReturnType<typeof puerta>;

/** Qué dice quien modera en este momento. Con una sola persona no hay pareja ni grupo: quien modera le lleva la contraria. */
const guionDe = (c: Caso, e: Sesion) => { const { deAUno, ...g } = c.guion[e.momento]; return e.momento !== "sala" && e.personas.length === 1 ? { ...g, ...deAUno } : g; };
/** Lo que ve quien modera: todo, con el guion del momento. */
export function vistaModera(e: Sesion, ahora: number) {
  const c = casoDe(e.caso);
  return {
    nombre: e.nombre, portada: portada(c), momento: e.momento, desde: e.desde, ultimo: e.ultimo ?? null, ahora, guion: guionDe(c, e),
    momentos: MOMENTOS.map((k) => ({ id: k, nombre: nombreDe(k, real(c)), minutos: c.guion[k].minutos })),
    gente: e.personas.map((p) => ({ id: p.id, nombre: p.nombre, dentro: !!p.llave, paso: pasoDe(e, p), aportes: Object.fromEntries(LISTA_APORTES.map((k) => [k, veces(e, p.id, k)])) as Record<Aporte, number>, hoja: hoja(e, p.id), evidencias: evidencias(e, p.id), evaluaciones: e.evaluaciones[p.id] ?? [] })),
    debate: ya(e, "debate") ? { eligieron: eligieron(e, c), parejas: e.parejas.map((g) => g.map((q) => deId(e, q)!.nombre)), defiende: e.defiende ? { nombre: deId(e, e.defiende.quien)?.nombre ?? "", opcion: nombreOpcion(c, e.defiende.opcion)! } : null, objeciones: c.opciones.map((o) => ({ id: o.id, nombre: o.nombre, dice: o.objeciones })), nadie: nadie(e, c).map(ficha) } : null,
    numero: e.numero ?? null, mismos: mismos(e, c), calcula: !!MODELOS[e.caso], nuevo: ya(e, "futuros") ? c.nuevo : null,
  };
}
export type VistaModera = ReturnType<typeof vistaModera>;
