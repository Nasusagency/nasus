/**
 * Academia · el trabajo te busca. Qué le llega a cada quien a su celular cuando no tiene la página abierta y qué tan seguido
 * insiste Don Rubén. Reglas puras: sin red ni base. Cada aviso trae una clave y se manda una sola vez. Se leen en la pantalla
 * bloqueada: aquí nunca va lo que solo sabe una persona.
 */
import { solo } from "./compania";
import { medianoche, nombreDia } from "./dias";
import { fecha, hora as reloj, rato } from "./horario";
import { LISTA_PUESTOS, pesos, type Puesto } from "./futbol";
import { acuerdoDe, guionDe } from "./guion";
import { APURA, JUNTA, LLEGA, MEDIA, PERMISO, PRONTO, RACHA, REPORTE, SOLO, TAREA } from "./insistir-textos";
import { AUSENTE, SIN, type Junta } from "./junta";
import { TIMBRA, type Linea } from "./linea";
import type { Semana } from "./semana";

const MIN = 60_000, HORA = 60 * MIN;
export const CLASES = ["llamada", "fuera", "sala", "permiso", "cita", "recado", "dia", "jefe"] as const;
/** Van de lo más urgente a lo que puede esperar. */
export type Clase = (typeof CLASES)[number];
export type Busca = { clave: string; clase: Clase; titulo: string; texto: string; /** Después de esta hora ya no sirve. */ vence: number };
/** Con la página enfrente ya se enteró: estos no se vuelven a mandar. Los demás sí, si se va sin resolverlo. */
export const UNA_VEZ: readonly Clase[] = ["llamada", "recado", "dia"];

/**
 * Todo se reparte según lo que dura la sesión. Don Rubén pregunta a esta parte del día y aprieta cuando falta un tercio y un noveno:
 * de 2:00 a 3:30 son las 2:10, 2:25, 2:45, 3:00 y 3:20. En un día de muchas horas aprieta dos horas y media hora antes.
 */
const PREGUNTA = [0.11, 0.28, 0.5], APRIETA = [[3, 2 * HORA], [9, 30 * MIN]] as const;
/** Lo que cabe esperar entre un recordatorio y otro: diez minutos en una sesión de hora y media, hasta una hora si dura todo el día. */
const pausa = (e: Semana, max = HORA) => Math.min(max, Math.max(5 * MIN, Math.round((e.dura ?? 9 * HORA) / 9 / MIN) * MIN));
/** Si quien guía mueve los días, todo pasa en una tarde: ahí pregunta según el rato que llevas fuera. */
const FUERA = [10 * MIN, 30 * MIN, 90 * MIN];
/** Cuánto antes de la sesión se avisa que ya mero. El reloj pasa cada cinco minutos. */
export const ANTES = 15 * MIN;
/** De qué hora a qué hora se vale escribirle a alguien. Una llamada o alguien esperando en la sala tienen más margen. */
const CALMA = [8, 21], GENTE = [7, 23];

const hace = (t: number) => (t - medianoche(t)) / HORA;
const entre = (t: number, [de, a]: number[]) => hace(t) >= de && hace(t) <= a;
const lista = (x: string[]) => new Intl.ListFormat("es-MX").format(x);
const nombre = (e: Semana, p: Puesto) => e.jugadores[p]?.apodo || guionDe(e).puestos[p].nombre;
const pon = (t: string, x: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => x[k] ?? "");
/** El que sigue de una lista revuelta: en la semana no se le repite ninguno a la misma persona mientras alcancen. */
function frase(textos: readonly string[], e: Semana, p: Puesto, n: number): string {
  const o = textos.map((_, i) => i); let s = (e.semilla ^ Math.imul(LISTA_PUESTOS.indexOf(p) + 1, 2654435761)) >>> 0;
  for (let i = o.length - 1; i > 0; i--) { s = (Math.imul(s ^ (s >>> 15), 2246822519) + i) >>> 0; const k = s % (i + 1); [o[i], o[k]] = [o[k], o[i]]; }
  return textos[o[n % o.length]];
}

/** Lo que le falta a esa persona para que hoy ya no la busquen; null si ya cumplió. */
export function falta(e: Semana, p: Puesto, ahora: number): { que: "llegar" | "tarea" | "permiso" | "junta" | "reporte"; junta?: { asunto: string; con: string[] }; todo: string[] } | null {
  const j = e.jugadores[p]; if (e.fase !== "abierto" || !j?.llave) return null;
  if (!j.lugar) return { que: "llegar", todo: ["llegar"] };
  const a = guionDe(e).acuerdos.find((x) => x.dia === e.dia && x.firman.includes(p) && e.acuerdos[x.id] && !e.acuerdos[x.id].cerrado), tarea = !j.listo && j.tarea.estado !== "hecha";
  // Con quién: los que también firman; si nadie más firma, con quien sea del equipo. Vacío: hoy le toca decidir sin compañía.
  const estan = LISTA_PUESTOS.filter((q) => q !== p && e.jugadores[q]?.llave), con = estan.filter((q) => a?.firman.includes(q));
  const junta = a && { asunto: a.asunto, con: solo(e, p, ahora) ? [] : (con.length ? con : estan).map((q) => nombre(e, q)) };
  const todo = [...(tarea ? ["tu trabajo de hoy"] : []), ...(junta ? [junta.con.length ? `la junta por «${junta.asunto}»` : `decidir «${junta.asunto}»`] : []), ...(j.listo ? [] : ["tu reporte"])];
  if (!todo.length) return null;
  return { que: tarea ? (j.tarea.estado === "permiso" ? "permiso" : "tarea") : junta ? "junta" : "reporte", junta, todo };
}

/** Las veces que Don Rubén ya preguntó hoy, de la primera a la última. Máximo cinco: cada una tiene su número y sale una vez. */
type Vez = { k: number; hora: number; aprieta: 0 | 1 | 2 };
function veces(e: Semana, ahora: number, visto: number): Vez[] {
  const abrio = e.abrioEn ?? 0, c = e.cierraEn, d = e.dura ?? 0;
  if (e.ritmo === "guia") return FUERA.map((m, k): Vez => ({ k, hora: Math.max(visto, abrio) + m, aprieta: 0 })).filter((x) => x.hora <= ahora && entre(x.hora, CALMA));
  if (!c || !d) return [];
  return [...PREGUNTA.map((f, k): Vez => ({ k, hora: abrio + Math.round((d * f) / MIN) * MIN, aprieta: 0 })), ...APRIETA.map(([parte, max], i): Vez => ({ k: 3 + i, hora: c - Math.min(max, Math.round(d / parte / MIN) * MIN), aprieta: (i + 1) as 1 | 2 }))]
    .filter((x) => x.hora <= ahora && entre(x.hora, CALMA));
}
function pregunta(e: Semana, p: Puesto, x: Vez): string {
  const f = falta(e, p, x.hora); if (!f) return "";
  const n = (Math.max(1, e.dia) - 1) * 3 + (x.k % 3), finanzas = nombre(e, "finanzas"), racha = e.jugadores[p]!.racha ?? 0;
  const con = { hora: reloj(x.hora), cierra: e.cierraEn ? reloj(e.cierraEn) : "", quedan: e.cierraEn ? rato(Math.max(1, Math.round((e.cierraEn - x.hora) / MIN))) : "", que: lista(f.todo), asunto: f.junta?.asunto ?? "", con: lista(f.junta?.con ?? []), finanzas, racha: String(racha) };
  const de = x.aprieta === 1 ? APURA : x.aprieta === 2 ? MEDIA : f.que === "llegar" ? (racha > 1 && x.k === 0 ? RACHA : LLEGA) : f.que === "tarea" ? TAREA : f.que === "permiso" ? PERMISO : f.que === "reporte" ? REPORTE : f.junta!.con.length ? JUNTA : SOLO;
  return pon(frase(de, e, p, x.aprieta ? e.dia : n), con);
}
/** Los mensajes que ya le dejó hoy a quien todavía no llega: los encuentra al entrar, aunque no tenga los avisos prendidos. */
export function mensajes(e: Semana, p: Puesto, ahora: number): { hora: number; texto: string }[] {
  if (e.fase !== "abierto" || e.ritmo !== "real" || e.jugadores[p]?.lugar) return [];
  return veces(e, ahora, 0).map((x) => ({ hora: x.hora, texto: pregunta(e, p, x) })).filter((x) => x.texto);
}

/** Todo lo que en este momento amerita buscar a esa persona, de lo más urgente a lo menos. Quien llama decide si ya se mandó. */
export function busca(e: Semana, x: { linea: Linea | null; juntas: Junta[] }, p: Puesto, ahora: number): Busca[] {
  const j = e.jugadores[p], o: Busca[] = [], club = e.club.nombre, visto = x.linea?.ve?.[p] ?? 0; if (!j?.llave) return o;
  const va = (clase: Clase, clave: string, titulo: string, texto: string, vence: number) => { if (vence > ahora) o.push({ clase, clave: `${clase}:${clave}`, titulo, texto, vence }); };
  if (e.fase === "final") { if (entre(ahora, GENTE)) va("dia", "final", guionDe(e).termina, `Entra a ver cómo quedó ${club}.`, ahora + 12 * HORA); return o; }
  // Movieron la fecha: quien ya la había apuntado se tiene que enterar. Si ya mero abre, basta con el aviso de siempre.
  if (e.abreEn && e.cambio && ahora < e.abreEn - ANTES - MIN && entre(ahora, GENTE)) va("dia", `cambio:${Math.round(e.abreEn / MIN)}`, "Hay nueva fecha", `${club} abre el ${fecha(e.abreEn)} a las ${reloj(e.abreEn)}`, Math.min(e.abreEn, e.cambio + 12 * HORA));
  // Ya mero abre: para que llegue con el celular cargado y a tiempo.
  if (e.abreEn && ahora >= e.abreEn - ANTES - MIN && entre(ahora, GENTE)) va("dia", `antes:${Math.round(e.abreEn / MIN)}`, `${club} abre a las ${reloj(e.abreEn)}`, frase(PRONTO, e, p, e.dia), e.abreEn);
  if (e.fase !== "abierto") return o;
  /** Un día que se vuelve a abrir porque no llegó nadie vuelve a avisar. */
  const hoy = `${e.dia}${e.faltaron ? `-${e.faltaron}` : ""}`;
  const guia = e.ritmo === "guia", r = pausa(e, 30 * MIN), gente = guia || entre(ahora, GENTE), calma = guia || entre(ahora, CALMA), cierra = e.cierraEn ?? ahora + 12 * HORA;
  if (gente) {
    const c = x.linea?.llamadas.find((y) => y.timbra[p]), t = c?.timbra[p];
    if (t) va("llamada", `${c!.id}:${t.desde}`, `${nombre(e, t.de)} te está llamando`, `${club}. Toca para contestar.`, t.desde + TIMBRA);
    for (const s of x.juntas) {
      const a = acuerdoDe(guionDe(e), s.id); if (!a || s.dia !== e.dia || e.acuerdos[s.id]?.cerrado) continue;
      const estan = s.gente.filter((q) => q !== p && ahora - (s.visto[q] ?? 0) <= (s.etapa === "sala" ? SIN : AUSENTE)), quienes = lista(estan.map((q) => nombre(e, q))), varios = estan.length > 1; if (!estan.length) continue;
      if (s.etapa === "sala") {
        if (s.gente.includes(p) || !a.firman.includes(p)) continue;
        va("sala", `${s.id}:${s.abrio}:1`, `${quienes} ${varios ? "te esperan" : "te espera"} en la sala`, `Es por «${a.asunto}». Pide los cuatro números y entra.`, s.abrio + 5 * MIN);
        if (ahora - s.abrio >= 5 * MIN) va("sala", `${s.id}:${s.abrio}:2`, `${quienes} ${varios ? "llevan" : "lleva"} ${Math.floor((ahora - s.abrio) / MIN)} minutos esperándote`, `Es por «${a.asunto}». Si ahorita no puedes, avísale.`, ahora + 20 * MIN);
      } else if (s.etapa !== "fin" && s.gente.includes(p) && ahora - (s.visto[p] ?? 0) > AUSENTE)
        va("fuera", `${s.id}:${s.visto[p] ?? 0}`, "Te saliste de la junta", `El reloj se detuvo. ${quienes} ${varios ? "te esperan" : "te espera"}; en tres minutos pueden seguir sin ti.`, (s.visto[p] ?? 0) + SIN);
    }
  }
  if (!calma) return o;
  if (p === "finanzas") for (const q of LISTA_PUESTOS) {
    const t = e.jugadores[q]?.tarea; if (t?.estado !== "permiso") continue;
    const monto = -(guionDe(e).turnos[q][e.dia - 1].tarea.opciones![t.opcion!].efecto.caja ?? 0), desde = t.desde ?? ahora, clave = `${e.dia}:${q}:${desde}`;
    va("permiso", `${clave}:1`, `${nombre(e, q)} necesita tu sí`, `Quiere gastar ${pesos(monto)}. Sin ti no puede seguir.`, desde + r);
    if (ahora - desde >= r) va("permiso", `${clave}:2`, `${nombre(e, q)} sigue esperándote`, `Dile que sí o dile que no, pero contéstale. Son ${pesos(monto)}.`, cierra);
  }
  for (const a of guionDe(e).acuerdos) {
    const f = e.acuerdos[a.id], c = f?.cita; if (a.dia !== e.dia || !c || f.cerrado || f.sala?.gente.length || !a.firman.includes(p)) continue;
    const antes = Math.min(12 * MIN, r), clave = `${a.id}:${c.hora}`, dijo = c.van[p], van = LISTA_PUESTOS.filter((q) => q !== p && c.van[q]).map((q) => nombre(e, q));
    if (dijo === undefined && ahora < c.hora - antes) va("cita", clave, `${nombre(e, c.de)} quiere verte a las ${reloj(c.hora)}`, `Es por «${a.asunto}». Di si llegas.`, c.hora);
    if (dijo === false) continue;
    if (ahora >= c.hora - antes && ahora < c.hora) va("cita", `${clave}:antes`, `Junta a las ${reloj(c.hora)}`, `«${a.asunto}»${van.length ? ` con ${lista(van)}` : ""}. Vete acercando.`, c.hora);
    if (ahora >= c.hora && dijo) va("cita", `${clave}:ya`, "Ya es hora y la sala está vacía", `Quedaron de verse a las ${reloj(c.hora)} por «${a.asunto}». Ábrela tú.`, c.hora + 20 * MIN);
  }
  // Lo que le contestó alguien del equipo. Lo de Don Rubén y lo que notó comiendo con alguien lo lee adentro.
  j.avisos.filter((a) => a.dia === e.dia).forEach((a, i) => { if (LISTA_PUESTOS.some((q) => q !== p && nombre(e, q) === a.de)) va("recado", `${e.dia}:${i}`, a.de, a.texto, cierra); });
  // El titular del periódico invita a entrar y no le cuenta a nadie algo que no deba saber: es el mismo para todos.
  if (!j.lugar) { const t = e.diario.find((d) => d.dia === e.dia); va("dia", hoy, `${nombreDia(e.dia)} en ${club}`, t?.titular ?? "Ya abrió la oficina. Te están esperando.", Math.min(cierra, (e.abrioEn ?? ahora) + 3 * HORA)); }
  const u = j.calla === e.dia ? undefined : veces(e, ahora, visto).at(-1), fuera = ahora - visto;
  // No pregunta a quien acaba de estar aquí; ya casi al cierre, con menos rato basta.
  if (u && (guia || fuera >= (u.aprieta ? Math.min(FUERA[0], pausa(e) / 2) : pausa(e)))) { const t = pregunta(e, p, u); if (t) va("jefe", `${hoy}:${guia ? "g" : "v"}${u.k}`, "Don Rubén", t, Math.min(cierra, u.hora + 3 * HORA)); }
  return o.sort((a, b) => CLASES.indexOf(a.clase) - CLASES.indexOf(b.clase));
}
