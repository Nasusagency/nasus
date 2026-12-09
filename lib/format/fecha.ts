// Las fechas se guardan en UTC. Las pantallas se renderizan en servidores de
// Vercel (UTC), así que sin zona explícita mostrarían la hora 6 h adelantada.
// México (CDMX, Guadalajara) no tiene horario de verano desde 2022: UTC−6.
export const ZONA_MX = "America/Mexico_City";

const aFecha = (valor: string | number | Date | null | undefined): Date | null => {
  if (valor === null || valor === undefined || valor === "") return null;
  const fecha = valor instanceof Date ? valor : new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

/** Fecha y hora en hora de México. `corta` = 3/12/26, 4:05 p.m. */
export function fechaHoraMx(valor: string | number | Date | null | undefined, corta = false): string {
  const fecha = aFecha(valor);
  if (!fecha) return "—";
  return fecha.toLocaleString("es-MX", corta ? { dateStyle: "short", timeStyle: "short", timeZone: ZONA_MX } : { timeZone: ZONA_MX });
}

/** Solo la fecha (día de calendario en hora de México). */
export function fechaMx(valor: string | number | Date | null | undefined, opciones: Intl.DateTimeFormatOptions = {}): string {
  const fecha = aFecha(valor);
  if (!fecha) return "—";
  return fecha.toLocaleDateString("es-MX", { ...opciones, timeZone: ZONA_MX });
}
