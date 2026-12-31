import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import type { Semana } from "./semana";

/**
 * El mismo puesto en el celular y en la computadora. Quien ya está dentro pide seis números y los escribe en el otro aparato;
 * cambian solos cada dos minutos. No se guardan: se calculan con un secreto del servidor y la huella de su primer aparato, así
 * que dejan de servir si quien guía libera el puesto. Cada aparato recibe su propia llave.
 */
const RATO = 120_000;
function clave(codigo: string, p: Puesto, huella: string, turno: number): string {
  const s = process.env.ADMIN_JWT_SECRET; if (!s) throw new Error("sin_secreto");
  return String(createHmac("sha256", s).update(`academia-aparato|${codigo}|${p}|${huella}|${turno}`).digest().readUIntBE(0, 6) % 1_000_000).padStart(6, "0");
}
/** Los seis números de este momento y hasta qué hora sirven. */
export const pedirClave = (codigo: string, e: Semana, p: Puesto, ahora: number) => { const t = Math.floor(ahora / RATO); return { clave: clave(codigo, p, e.jugadores[p]!.llave, t), vence: (t + 2) * RATO }; };
/** De quién son esos seis números; null si no son de nadie o ya cambiaron. */
export function deQuien(codigo: string, e: Semana, dada: unknown, ahora: number): Puesto | null {
  const c = String(dada ?? "").replace(/\D/g, ""), t = Math.floor(ahora / RATO); if (c.length !== 6) return null;
  let quien: Puesto | null = null;
  for (const p of LISTA_PUESTOS) { const h = e.jugadores[p]?.llave; if (h) for (const x of [t, t - 1]) if (timingSafeEqual(Buffer.from(clave(codigo, p, h, x)), Buffer.from(c))) quien ??= p; }
  return quien;
}
