import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { SIRVEN, type Semana } from "./semana";

/**
 * El mismo puesto en el celular y en la computadora. Quien ya está dentro pide seis números y los escribe en el otro aparato.
 * Solo existen si alguien los pidió, sirven unos minutos y una sola vez. No se guardan: se calculan con un secreto del servidor,
 * la huella de su primer aparato y la hora en que los pidió. Cada aparato recibe su propia llave.
 */
function clave(codigo: string, p: Puesto, huella: string, pidio: number): string {
  const s = process.env.ADMIN_JWT_SECRET; if (!s) throw new Error("sin_secreto");
  return String(createHmac("sha256", s).update(`academia-aparato|${codigo}|${p}|${huella}|${pidio}`).digest().readUIntBE(0, 6) % 1_000_000).padStart(6, "0");
}
/** Los seis números que acaba de pedir (`pideNumeros`) y hasta qué hora sirven. */
export function pedirClave(codigo: string, e: Semana, p: Puesto) { const j = e.jugadores[p]!, pidio = j.pidio ?? 0; return { clave: clave(codigo, p, j.llave, pidio), vence: pidio + SIRVEN }; }
/** De quién son esos seis números; null si nadie los pidió, ya se usaron o ya vencieron. */
export function deQuien(codigo: string, e: Semana, dada: unknown, ahora: number): Puesto | null {
  const c = String(dada ?? "").replace(/\D/g, ""); if (c.length !== 6) return null;
  let quien: Puesto | null = null;
  for (const p of LISTA_PUESTOS) { const j = e.jugadores[p]; if (j?.llave && j.pidio && ahora < j.pidio + SIRVEN && timingSafeEqual(Buffer.from(clave(codigo, p, j.llave, j.pidio)), Buffer.from(c))) quien ??= p; }
  return quien;
}
