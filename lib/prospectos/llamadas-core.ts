import { aE164 } from "@/lib/telefono/twilio-core";
import type { Estatus } from "./core";
import type { Fin, Resultado } from "@/lib/telefono/llamada-ia-core";

/** Reglas de las llamadas con IA a prospectos (puro). El tope, los intentos y «no llamar» los cuida la base (0106). */
export const MAX_DIA = 20;
export const topeDia = (v = process.env.LLAMADA_IA_DIA) => { const n = Number(v?.trim() || MAX_DIA); return Number.isInteger(n) && n >= 0 ? Math.min(n, 100) : MAX_DIA; };

/** Solo números de México, y no los 800 ni 900. */
export function telefonoLlamable(v: string | null): string | null {
  const t = aE164(v);
  return t && /^\+52[1-9]\d{9}$/.test(t) && !/^\+52[89]00/.test(t) ? t : null;
}

const ZONA: Record<string, string> = { "baja california": "America/Tijuana", "baja california sur": "America/Mazatlan", sonora: "America/Hermosillo", sinaloa: "America/Mazatlan", nayarit: "America/Mazatlan", "quintana roo": "America/Cancun" };
const FERIADOS = new Set(["01-01", "05-01", "09-16", "12-25"]);
/** Lunes a viernes de 9 a 18 en la hora de la empresa, sin los feriados de fecha fija. */
export function enHorario(estado: string | null, ahora = new Date()): boolean {
  const zona = ZONA[(estado ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()] ?? "America/Mexico_City";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zona, weekday: "short", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(ahora).map((x) => [x.type, x.value]));
  const hora = Number(p.hour);
  return p.weekday !== "Sat" && p.weekday !== "Sun" && hora >= 9 && hora < 18 && !FERIADOS.has(`${p.month}-${p.day}`);
}

export const NO_SE_PUEDE = {
  telefono: "Esta empresa no tiene un teléfono de México al que se pueda llamar.",
  descartado: "Está descartada. Cámbiale el estatus si quieres llamarle.",
  lead: "Ya es un contacto del CRM: llámale tú desde su ficha.",
  horario: "Solo se llama de lunes a viernes, de 9 a 18 h en su ciudad, y no en días festivos.",
  no_llamar: "Pidió que no le llamen. A ese número no se le vuelve a marcar.",
  ya_hablaron: "Ya hablaron con la IA. Lo que sigue lo hace una persona.",
  hoy: "Ya se le marcó hoy. Intenta otro día.",
  intentos: "Ya se le marcó dos veces sin respuesta.",
  ocupada: "Hay otra llamada abierta. Espera a que termine.",
  tope: "Ya se hicieron todas las llamadas de hoy.",
} as const;
export type Motivo = keyof typeof NO_SE_PUEDE;
export const esMotivo = (v: unknown): v is Motivo => typeof v === "string" && Object.hasOwn(NO_SE_PUEDE, v);

/** Cómo queda la empresa después de la llamada. null = sigue igual (buzón, conmutador, no contestó o falló). */
export function estatusTras(fin: Fin, segundos: number, r: Resultado | null): Estatus | null {
  if (!segundos || fin === "buzon" || fin === "conmutador" || fin === "falla") return null;
  if (r?.no_llamar || r?.interes === "no") return "descartado";
  return r?.interes === "si" ? "respondio" : "contactado";
}
