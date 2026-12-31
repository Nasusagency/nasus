/** Aparte para que el celular no cargue la historia: ahí están los secretos de todos los puestos. */
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;
/** Hora de México todo el año (sin horario de verano). */
export const MX = 6 * 3_600_000;
export const DIA_MS = 86_400_000;
/** Medianoche en México del día en que cae `t`. */
export const medianoche = (t: number) => Math.floor((t - MX) / DIA_MS) * DIA_MS + MX;
