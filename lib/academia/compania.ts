/** Con quién se cuenta hoy. Aparte porque lo usan las reglas de la semana y las de los avisos. Puro. */
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import type { Semana } from "./semana";

/** Horas antes del cierre en que ya no se espera a quien no llegó. */
export const ULTIMAS = 3;
export const ultimas = (e: Semana, ahora: number) => e.ritmo === "real" && !!e.cierraEn && ahora >= e.cierraEn - ULTIMAS * 3_600_000;
/** Quien juega sin compañía decide sin junta: con un solo jugador, o si ya casi cierra el día y nadie más llegó. */
export function solo(e: Semana, p: Puesto, ahora: number): boolean {
  const otros = LISTA_PUESTOS.map((q) => (q === p ? undefined : e.jugadores[q])).filter((j) => j?.llave);
  return !otros.length || (ultimas(e, ahora) && otros.every((j) => !j!.lugar));
}
