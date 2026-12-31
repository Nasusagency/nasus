/**
 * Academia · qué se puede decir de cada persona a partir de lo que decidió. Puro y sin IA: diez factores de 0 a 100, cada uno
 * con cuántas decisiones lo respaldan; con pocas no se dice nada. No es una prueba psicológica: es lo que hizo aquí.
 */
import type { AvisoDado } from "./avisos-store";
import type { Celda, HojaXlsx } from "@/lib/excel/escribir";
import { LISTA_PUESTOS, PUESTOS, type Puesto } from "./futbol";
import type { Medida } from "./juegos";
import { acuerdo } from "./semana-historia";

export type Dato = { dia: number; junta: string | null; puesto: Puesto; tipo: string; dato: Medida; creado_at?: string };
export const FACTORES = {
  entenderse: ["Entenderse con otros", "Rondas de El infiltrado, La caja fuerte y Retrato hablado"],
  compartir: ["Compartir lo que sabe", "Qué hizo con su carta en cada junta. Avisar sin exponer a la persona cuenta igual que contarlo todo"],
  cambiar: ["Cambiar de idea con razones", "Votos que se mueven después de platicar, y corregir un cálculo hecho a ojo"],
  sostener: ["Sostener lo que piensa", "Mantener su voto cuando nadie más opina igual, o pedir que se vuelva a hablar antes de firmar"],
  cooperar: ["Cooperar", "Lo que pone en La caja común, con y sin tentación, y ayudar a alguien del equipo"],
  cara: ["Dar la cara", "Ofrecerse a dar la mala noticia, contar lo delicado y no engañar al jefe"],
  afecta: ["Ver a quién le afecta", "Aciertos en «¿A quién le duele?»"],
  numeros: ["Manejar números", "Rondas de ¿Cuánto es?: el cálculo a ojo y el final"],
  organizarse: ["Organizarse", "Llegar, terminar y entregar cada día; puntualidad en las citas; El orden"],
  escribir: ["Escribir para que le entiendan", "Lo que traía cada correo, revisado por la IA. Lo que se revisó la propia persona no cuenta"],
} as const;
export type Factor = keyof typeof FACTORES;
/** Con menos decisiones que estas, todavía no alcanza para saberlo. */
export const SUFICIENTES = 3;

const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);
const si = (x: unknown) => (x === true ? 1 : 0);
/** Cada decisión que dice algo de un factor, de 0 a 1. */
export function evidencias(datos: Dato[], p: Puesto): [Factor, number][] {
  const o: [Factor, number][] = [], mios = datos.filter((x) => x.puesto === p), solo = new Map<string, boolean>();
  for (const { tipo, dato: d, junta } of mios) switch (tipo) {
    case "ronda":
      if (d.juego === "infiltrado" && "acerto" in d) o.push(["entenderse", si(d.acerto)]);
      if (d.juego === "fuerte") o.push(["entenderse", d.gano ? 1 - Math.min(2, n(d.errores)) / 4 : 0]);
      if (d.juego === "retrato") o.push(["entenderse", d.papel === "describe" ? n(d.le_atinaron) / 100 : si(d.acerto)]);
      if (d.juego === "orden") o.push(["organizarse", d.gano ? 1 - Math.min(2, n(d.fallas)) / 4 : 0]);
      if (d.juego === "comun") o.push(["cooperar", n(d.puso) / 10]);
      if (d.juego === "cuanto") { o.push(["numeros", 1 - Math.min(100, n(d.ojo_falla)) / 100], ["numeros", d.a_la_primera ? 1 : d.acerto ? 0.6 : 0]); if (n(d.ojo_falla) > 20) o.push(["cambiar", si(d.acerto)]); }
      break;
    case "carta": {
      if (!d.despues) { o.push(["compartir", d.que === "todo" ? 1 : d.que === "parte" ? (d.clase === "ajeno" ? 1 : 0.5) : 0]); break; }
      // Primero se lo guardó y luego lo contó: cuenta como una sola decisión, casi tan buena como contarlo de entrada.
      const i = o.findLastIndex(([f]) => f === "compartir"); if (i >= 0) o[i] = ["compartir", Math.max(o[i][1], 0.8)]; break;
    }
    case "voto":
      if (n(d.vuelta) > 1) { o.push(["cambiar", d.cambio || d.sumo ? 1 : 0]); if (solo.get(junta ?? "")) o.push(["sostener", d.cambio ? 0 : 1]); }
      solo.set(junta ?? "", d.solo === true); break;
    case "reabre": o.push(["sostener", 1]); break;
    case "duele": o.push(["afecta", si(d.acerto)]); break;
    case "cara": o.push(["cara", si(d.se_ofrecio)]); break;
    case "reporte": if (n(d.delicados)) o.push(["cara", n(d.contados) / n(d.delicados)]); break;
    case "jefe": o.push(["cara", si(d.cierto)]); break;
    case "ayuda": o.push(["cooperar", 1]); break;
    case "puntual": { const t = n(d.tarde); o.push(["organizarse", t <= 5 ? 1 : t <= 15 ? 0.5 : 0]); break; }
    case "dia": o.push(["organizarse", (si(d.llego) + si(d.termino) + si(d.entrego)) / 3]); break;
    case "correo": if (d.reviso === "ia") o.push(["escribir", (si(d.uno) + si(d.dos) + si(d.tres)) / 3]); break;
  }
  return o;
}
export type Resultado = Record<Factor, { valor: number | null; de: number }>;
export function medir(datos: Dato[], p: Puesto): Resultado {
  const e = evidencias(datos, p);
  return Object.fromEntries((Object.keys(FACTORES) as Factor[]).map((f) => { const x = e.filter(([k]) => k === f).map(([, v]) => v); return [f, { valor: x.length < SUFICIENTES ? null : Math.round(x.reduce((s, v) => s + v, 0) / x.length * 100), de: x.length }]; })) as Resultado;
}

const hora = (t?: string) => (t ? new Date(Date.parse(t) - 6 * 3_600_000).toISOString().slice(0, 16).replace("T", " ") : "");
const palabra = (v: unknown): Celda => (typeof v === "boolean" ? (v ? "sí" : "no") : typeof v === "number" ? v : v === undefined ? "" : String(v));
/** Por qué se le buscó a alguien con la página cerrada. */
const BUSCO: Record<string, string> = { llamada: "Le marcaron", fuera: "Se salió de una junta", sala: "Le esperaban en la sala", permiso: "Le pedían autorizar un gasto", cita: "Quedaron de verse", recado: "Le contestaron algo", dia: "Empezó o terminó el día", jefe: "Don Rubén preguntó por su trabajo" };
const minutos = (x: AvisoDado) => (x.volvio_at ? Math.max(0, Math.round((Date.parse(x.volvio_at) - Date.parse(x.creado_at)) / 6_000) / 10) : null);
const mitad = (x: number[]) => (x.length ? x.sort((a, b) => a - b)[Math.floor((x.length - 1) / 2)] : null);
/** El libro que baja quien guía: resumen por persona, cada junta, todas las decisiones (una por renglón) y cuánto tarda cada quien en volver. */
export function hojas(club: string, apodos: Partial<Record<Puesto, string>>, datos: Dato[], avisos: AvisoDado[] = []): HojaXlsx[] {
  const gente = LISTA_PUESTOS.filter((p) => apodos[p]), r = new Map(gente.map((p) => [p, medir(datos, p)])), f = Object.keys(FACTORES) as Factor[], quien = gente.map((p) => `${apodos[p]} (${PUESTOS[p].nombre})`);
  const claves = [...new Set(datos.flatMap((x) => Object.keys(x.dato)))].filter((k) => k !== "acuerdo").sort(), fin = datos.filter((x) => x.tipo === "junta_termina"), juntas = [...new Set(fin.map((x) => x.junta))];
  return [
    { nombre: "Resumen", anchos: [34, ...gente.map(() => 22), 70], filas: [
      [club], ["Lo que cada quien hizo en el juego. No es una prueba psicológica ni sirve para comparar personas entre sí."], [`En blanco: hubo menos de ${SUFICIENTES} decisiones y todavía no alcanza para saberlo.`], [],
      ["De 0 a 100", ...quien, "De dónde sale"], ...f.map((k): Celda[] => [FACTORES[k][0], ...gente.map((p) => r.get(p)![k].valor), FACTORES[k][1]]), [],
      ["Cuántas decisiones lo respaldan", ...quien], ...f.map((k): Celda[] => [FACTORES[k][0], ...gente.map((p) => r.get(p)![k].de)]),
    ] },
    { nombre: "Juntas", anchos: [30, 6, 10, 10, 10, 12, 60], filas: [["Acuerdo", "Día", "Minutos juntos", "Rondas", "Ganadas", "Votaciones", "Quiénes estuvieron"],
      ...juntas.map((id): Celda[] => { const x = fin.filter((y) => y.junta === id), d = x[0].dato; return [acuerdo(id ?? "")?.asunto ?? id, x[0].dia, n(d.min), n(d.rondas), n(d.ganadas), n(d.vueltas), x.map((y) => `${apodos[y.puesto] ?? PUESTOS[y.puesto].nombre}${y.dato.firmo ? "" : " (no firmó)"}`).join(", ")]; })] },
    { nombre: "Decisiones", anchos: [6, 17, 16, 24, 22, 16, ...claves.map(() => 13)], filas: [["Día", "Hora (México)", "Apodo", "Puesto", "Acuerdo", "Qué hizo", ...claves],
      ...datos.map((x): Celda[] => [x.dia, hora(x.creado_at), apodos[x.puesto] ?? "", PUESTOS[x.puesto].nombre, String(x.junta ?? x.dato.acuerdo ?? ""), x.tipo, ...claves.map((k) => palabra(x.dato[k]))])] },
    { nombre: "Avisos", anchos: [34, 17, 16, 24, 34, 18], filas: [["Solo de quien los prendió. Lo que tardó en volver se cuenta desde que salió el aviso."], [], ["", ...quien],
      ["Avisos que le llegaron", ...gente.map((p) => avisos.filter((x) => x.puesto === p).length)], ["Minutos en volver (lo más normal)", ...gente.map((p): Celda => mitad(avisos.filter((x) => x.puesto === p).map(minutos).filter((x) => x !== null)))], [],
      ["Por qué se le buscó", "Hora (México)", "Apodo", "Puesto", "Día", "Minutos en volver"], ...avisos.map((x): Celda[] => [BUSCO[x.clase] ?? x.clase, hora(x.creado_at), apodos[x.puesto] ?? "", PUESTOS[x.puesto].nombre, x.dia, minutos(x) ?? "no volvió"])] },
  ];
}
