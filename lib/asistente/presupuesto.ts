/**
 * Presupuesto de IA por negocio (docs/nasus-assistant-pro-promax.md §6). Puro: sin red ni base.
 * La IA va incluida en el plan; el gasto de cada espacio no debe pasar de ~20 % del precio.
 * Al acercarse al tope el sistema se administra solo: sigue atendiendo lo esencial y recorta lo accesorio.
 */
import type { Plan } from "./core";
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX } from "./planes";

export const FRACCION_PRESUPUESTO = 0.2;
/** Guarda diaria por espacio: frena abusos y bucles, no el uso normal. */
export const MENSAJES_DIA_ESPACIO = 100;
/** A partir de esta fracción del presupuesto se recorta lo accesorio. */
export const UMBRAL_AHORRO = 0.8;

const PRECIO: Record<Plan, number> = { basica: PRECIO_BASICA_DEFAULT, pro: PRECIO_PRO, promax: PRECIO_PROMAX };

/** Presupuesto mensual de IA en MXN. */
export const presupuestoMxn = (plan: Plan) => Math.round(PRECIO[plan] * FRACCION_PRESUPUESTO);

/** Esencial: lo que el cliente espera sí o sí. Accesorio: lo que se puede pausar sin que se note. */
export type Uso = "esencial" | "accesorio";

export type EstadoPresupuesto = "normal" | "ahorro" | "tope";

export function estadoPresupuesto(plan: Plan, gastoMxnMes: number): EstadoPresupuesto {
  const p = presupuestoMxn(plan);
  if (gastoMxnMes >= p) return "tope";
  if (gastoMxnMes >= p * UMBRAL_AHORRO) return "ahorro";
  return "normal";
}

/**
 * ¿Se permite esta llamada a la IA? En «ahorro» solo lo esencial; en «tope» tampoco lo esencial
 * pasa por IA (se responde con texto fijo y se avisa al dueño para subir de plan). La guarda diaria
 * aplica siempre.
 */
export function permitido(plan: Plan, gastoMxnMes: number, mensajesHoy: number, uso: Uso): boolean {
  if (mensajesHoy >= MENSAJES_DIA_ESPACIO) return false;
  const estado = estadoPresupuesto(plan, gastoMxnMes);
  if (estado === "tope") return false;
  if (estado === "ahorro") return uso === "esencial";
  return true;
}
