/** Los casos que se pueden usar y cómo se cierra cada uno. Trae las respuestas: solo servidor. */
import type { Caso } from "./caso";
import * as futuros from "./futuros";
import { SILLAS } from "./sillas";

export const CASOS: readonly Caso[] = [SILLAS];
/** El cálculo de un caso inventado. Un caso real no lleva: se cierra con lo que pasó de verdad. */
export const MODELOS: Readonly<Record<string, typeof futuros>> = { sillas: futuros };
/** `prueba`: un caso que solo existe en las pruebas automáticas. */
export function casoDe(id: string, prueba?: Caso): Caso {
  const c = prueba?.id === id ? prueba : CASOS.find((x) => x.id === id);
  if (!c) throw new Error("sin_caso");
  return c;
}
