/**
 * Las piezas con las que se escribe la historia de una empresa. Aquí no hay historia: solo cómo se arma cada parte y cómo firma sus
 * mensajes cada persona (de ahí sale también su cara, en `_ui/Cara.tsx`).
 */
import { Mayus, type Mundo } from "./empresa-mundo";
import type { Armado, Efecto, Nota, Opcion, Tarea } from "./guion";

export type Gente = {
  jefe: string; lupe: string; beto: string; tia: string; clienta: string; reportera: string; rival: string; inspectora: string; proveedor: string; nina: string;
};
export const genteDe = (x: Mundo): Gente => ({
  jefe: "Don Rubén", lupe: "Lupe, del taller", beto: "Beto, el repartidor", tia: "La tía Chayo", clienta: `${Mayus(x.clienta)}, de la fiesta`, reportera: `${x.reportera}, de El Diario`,
  rival: `${x.rival}, el de enfrente`, inspectora: `${x.inspectora}, inspectora`, proveedor: `${x.proveedor}, el proveedor`, nina: `${x.nina}, 8 años`,
});

/** Una opción de la tarea. `delicado`: lo que habría que contarle a Don Rubén. */
export const o = (texto: string, horas: number, efecto: Efecto, paso: string, delicado?: string): Opcion => ({ texto, horas, efecto, paso, ...(delicado ? { delicado } : {}) });
/** Un mensaje que solo ve esa persona. Con `si`, solo aparece cuando pasó eso antes. */
export const n = (de: string, texto: string, si?: string): Nota => ({ de, texto, ...(si ? { si } : {}) });
/** Lo que se oye en el taller: solo se entera quien fue. */
export const oye = (de: string, texto: string, si?: string): Nota => ({ de, texto, oficina: true, ...(si ? { si } : {}) });
export const elige = (de: string, asunto: string, cuerpo: string, a: Opcion, b: Opcion, c: Opcion): Tarea => ({ de, asunto, cuerpo, opciones: [a, b, c] });

type Final = [Efecto, string];
/** Un correo que se arma con frases. `bien`, `regular` y `mal`: qué pasa y cómo lo toma quien lo recibe. */
export const arma = (de: string, asunto: string, cuerpo: string, pide: string, trae: Armado["trae"], frases: Armado["frases"], bien: Final, regular: Final, mal: Final): Tarea => {
  const f = ([efecto, paso]: Final) => ({ efecto, paso });
  return { de, asunto, cuerpo, arma: { pide, trae, frases, niveles: { bien: f(bien), regular: f(regular), mal: f(mal) } } };
};
