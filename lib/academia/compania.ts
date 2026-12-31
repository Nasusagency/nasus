/** Con quién se cuenta hoy. Aparte porque lo usan las reglas de la semana y las de los avisos. Puro. */
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import type { Semana } from "./semana";

const TRES = 3 * 3_600_000;
/**
 * Hasta qué hora se espera a quien no ha llegado: el primer tercio de la sesión (de 2:00 a 3:30, hasta las 2:30). Si el día dura
 * muchas horas, hasta tres antes del cierre. Null cuando el día lo mueve quien guía: ahí no hay hora.
 */
export const esperaHasta = (e: Semana): number | null => (e.ritmo === "real" && e.cierraEn && e.abrioEn && e.dura ? e.abrioEn + Math.max(e.dura / 3, e.dura - TRES) : null);
export const ultimas = (e: Semana, ahora: number) => { const h = esperaHasta(e); return h !== null && ahora >= h; };
/** Quien juega sin compañía decide sin junta: con un solo jugador, o si ya se esperó y nadie más llegó. */
export function solo(e: Semana, p: Puesto, ahora: number): boolean {
  const otros = LISTA_PUESTOS.map((q) => (q === p ? undefined : e.jugadores[q])).filter((j) => j?.llave);
  return !otros.length || (ultimas(e, ahora) && otros.every((j) => !j!.lugar));
}
