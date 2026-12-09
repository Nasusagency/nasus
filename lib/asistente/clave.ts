import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Contraseña del tablero de Nasus Assistant. El dueño la pone por WhatsApp («CONTRASEÑA …»); se guarda solo el
 * hash scrypt con sal. Quien la escribe en el tablero recibe una cookie firmada que dura ~1 año en ese dispositivo.
 * La firma incluye el hash: cambiar o quitar la contraseña cierra la sesión de todos los dispositivos.
 */

const N = 16384, KEYLEN = 32;

export function hashClave(clave: string): string {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("hex")}$${scryptSync(clave, sal, KEYLEN, { N }).toString("hex")}`;
}

export function verificarClave(clave: string, guardado: string): boolean {
  const [alg, salHex, hashHex] = guardado.split("$");
  if (alg !== "scrypt" || !salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const calculado = scryptSync(clave.slice(0, 128), Buffer.from(salHex, "hex"), esperado.length, { N });
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";
export const cookieTablero = (token: string) => `nasus_tablero_${token.slice(0, 16)}`;
export const COOKIE_MAX_AGE = 400 * 24 * 60 * 60; // el máximo que respetan los navegadores

export function firmaAcceso(token: string, hash: string): string | null {
  const s = secreto();
  return s ? createHmac("sha256", s).update(`${token}:${hash}`).digest("hex") : null;
}

/** true si el tablero no tiene contraseña o la cookie es válida. Sin secreto configurado, falla cerrado. */
export function accesoTablero(token: string, hash: string | null | undefined, cookie: string | undefined): boolean {
  if (!hash) return true;
  const firma = firmaAcceso(token, hash);
  if (!firma || !cookie || !/^[a-f0-9]{64}$/.test(cookie)) return false;
  return timingSafeEqual(Buffer.from(firma, "hex"), Buffer.from(cookie, "hex"));
}
