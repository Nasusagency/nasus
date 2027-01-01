/**
 * Academia · el dilema de la semana, para platicarlo en casa: la decisión más difícil de cada semana que ya cerró. Quien acompaña a esa
 * persona escoge primero y después ve qué votó, por qué y qué pasó. No es una competencia: no hay opción correcta. Puro y sin IA.
 * De los demás solo sale lo que se contó en la junta, sin decir quién lo contó; de lo que alguien se calló no se dice nada.
 */
import { DIAS, nombreDia, semanaDe } from "./dias";
import type { Puesto } from "./futbol";
import type { Dato } from "./medir";
import { esPorque, type Porque } from "./porque";
import type { Quien } from "./resultado";
import { PESABA, PLATICA, type Voz } from "./resultado-textos";
import type { Semana } from "./semana";

type Op = 0 | 1 | 2;
/** Con qué empezó, con qué terminó y qué pesó más la última vez. Si la junta empezó de nuevo, cuenta la última. */
export type Votado = { primero: Op; final: Op; porque: Porque | null };
export function votoDe(mios: Dato[], id: string): Votado | null {
  const v = mios.filter((x) => x.tipo === "voto" && (x.junta ?? x.dato.acuerdo) === id), a = v[Math.max(0, v.findLastIndex((x) => x.dato.vuelta === 1))], u = v.at(-1); if (!a || !u) return null;
  return { primero: Number(a.dato.opcion) as Op, final: Number(u.dato.opcion) as Op, porque: esPorque(u.dato.porque) ? u.dato.porque : null };
}
/** Lo que esa persona hizo desde que tiene el puesto: lo de quien lo tuvo antes no es suyo. */
export const suyosDe = (datos: Dato[], p: Puesto) => { const desde = datos.findLastIndex((x) => x.puesto === p && x.tipo === "relevo"); return datos.slice(desde + 1).filter((x) => x.puesto === p); };
/** Cuántos tienen que firmar es una regla del juego: en casa no hace falta. */
const sinRegla = (x: string) => x.replace(/(^|\.)[^.]*firm(?:an|ar) al menos[^.]*\./i, "$1").trim();

/** Una por semana, de la más nueva a la más vieja. Vacío si todavía no cierra ninguna o no le tocó votar. */
export function dilemas(q: Quien, e: Pick<Semana, "dia" | "fase" | "acuerdos" | "diario">, datos: Dato[], voz: Voz) {
  const i = voz === "tu" ? 0 : 1, p = q.puesto, g = q.guion, mios = suyosDe(datos, p), cerro = e.fase === "abierto" ? e.dia - 1 : e.dia;
  return Array.from({ length: semanaDe(g.dias) }, (_, w) => w * DIAS.length).flatMap((antes) => {
    const fin = Math.min(g.dias, antes + DIAS.length); if (cerro < fin) return [];
    const van = g.acuerdos.filter((a) => a.dia > antes && a.dia <= fin).flatMap((a) => {
      const f = e.acuerdos[a.id], v = votoDe(mios, a.id), solo = f?.cerrado?.como === "solo" && f.firmas[p] && f.opcion !== null ? { primero: f.opcion as Op, final: f.opcion as Op, porque: null } : null;
      return f?.cerrado && (v ?? solo) ? [{ a, f, v: (v ?? solo)! }] : [];
    });
    const x = van.find((y) => y.a.platica) ?? van.at(-1); if (!x) return [];
    const { a, f, v } = x, firmo = f.cerrado!.decidido ? f.opcion as Op : null, bandera = (firmo === null ? a.nadie : a.opciones[firmo]).efecto.bandera, dice = (k: Puesto) => a.cuenta[k] ?? a.sabes[k]!;
    const t = g.titulares.find((y) => y.si && y.si === bandera && y.dia > a.dia), salio = t && e.diario.find((y) => y.dia === t.dia && y.titular === t.titular);
    const mesa = [...new Set(datos.filter((y) => y.tipo === "carta" && y.junta === a.id && y.puesto !== p && y.dato.que === "todo").map((y) => y.puesto))].filter((k) => a.sabes[k]).map(dice);
    return [{
      id: a.id, dia: nombreDia(a.dia), asunto: a.asunto, cuerpo: sinRegla(a.cuerpo), suya: a.sabes[p] ? dice(p) : null, mesa,
      opciones: a.opciones.map((o) => o.texto), primero: v.primero, final: v.final, firmo, pesaba: v.porque && PESABA[v.porque][i], paso: f.cerrado!.paso, diario: salio ? { de: g.cuadro?.bodega ? "En el pizarrón de la bodega, días después" : "En el periódico, días después", titular: salio.titular, nota: salio.nota } : null,
      /** Para platicarlo. `igual` o `otra`, según lo que escoja quien lo lee. */
      igual: PLATICA.igual[i], otra: PLATICA.otra[i], preguntas: [(v.primero !== v.final ? PLATICA.cambio : firmo !== null && firmo !== v.final ? PLATICA.firmaron : PLATICA.nada)[i], ...(voz === "su" ? [a.platica ?? PLATICA.casa] : [])],
    }];
  }).reverse();
}
export type Dilema = ReturnType<typeof dilemas>[number];
