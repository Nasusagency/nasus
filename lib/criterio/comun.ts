/** Nasus Criterio · lo que comparten el servidor y las pantallas: listas cerradas, límites y limpieza de texto. Sin contenido del caso. Puro. */

/** Cuántas personas caben. Con una sola también se puede: su pareja de debate es quien modera. */
export const CABEN = 8;
export const SEGURO = ["Casi nada", "Poco", "Más o menos", "Bastante", "Del todo"] as const;
export type Seguro = 1 | 2 | 3 | 4 | 5;
export const esSeguro = (x: unknown): x is Seguro => Number.isInteger(x) && (x as number) >= 1 && (x as number) <= SEGURO.length;

/** Lo que quien modera ve hacer a alguien y anota con un toque. Se cuenta lo que pasó, nunca quién habló más. */
export const APORTES = {
  dato: "Trajo un dato",
  pregunta: "Preguntó algo que hacía falta",
  explica: "Explicó bien lo que piensa alguien más",
  costo: "Reconoció lo que cuesta su decisión",
  usa: "Usó la idea de otra persona",
  puente: "Juntó dos posturas",
} as const;
export type Aporte = keyof typeof APORTES;
export const LISTA_APORTES = Object.keys(APORTES) as Aporte[];

/** «¿Volverías a decidir lo mismo?» Se contesta con lo que sabía ese día, no con cómo salió. */
export const VOLVERIA = { igual: "Sí, igual", forma: "Lo mismo, hecho de otra forma", otra: "Otra cosa" } as const;
export type Volveria = keyof typeof VOLVERIA;

/** Cuánto cabe en cada respuesta escrita. */
export const LARGO = { nombre: 24, razon: 700, cuesta: 300, cambiaria: 300, oyo: 300, paso: 140, alarma: 200, correo: 1_400, piensa: 500, pregunta: 300, nota: 600 } as const;
export const PASOS_PLAN = { min: 2, max: 5 } as const;

/** Quita lo que no se ve y los espacios de sobra. `lineas`: respeta los renglones. */
export function texto(v: unknown, max: number, lineas = false): string {
  if (typeof v !== "string") return "";
  const t = v.slice(0, max * 4).replace(/\r\n?/g, "\n").replace(/[^\P{C}\n]/gu, "").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n");
  return [...(lineas ? t.replace(/\n{3,}/g, "\n\n") : t.replace(/\n+/g, " ")).trim()].slice(0, max).join("").trim();
}
/** Menos de dos palabras no es una respuesta. */
export const dice = (t: string) => t.split(/\s+/).filter((p) => /\p{L}/u.test(p)).length >= 2;
