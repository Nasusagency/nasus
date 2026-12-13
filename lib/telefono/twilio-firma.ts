/** Firmas de los callbacks de Twilio (solo servidor: usa node:crypto). */
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Firma de Twilio (X-Twilio-Signature): HMAC-SHA1 en base64 de la URL completa + cada parámetro POST
 * (ordenados por nombre) como nombre+valor, con el Auth Token.
 */
export function firmaTwilio(url: string, params: Record<string, string>, authToken: string): string {
  const datos = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return createHmac("sha1", authToken).update(datos, "utf8").digest("base64");
}
export function firmaTwilioValida(url: string, params: Record<string, string>, authToken: string, firma: string | null): boolean {
  if (!firma || !authToken) return false;
  const a = Buffer.from(firmaTwilio(url, params, authToken)), b = Buffer.from(firma);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Token nuestro en la URL de estado (además de la firma de Twilio): HMAC del id de la llamada. */
export const tokenEstado = (id: string, secreto: string) => createHmac("sha256", secreto).update(`telefono-estado:${id}`).digest("hex").slice(0, 32);

