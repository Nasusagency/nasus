import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Publicar por WhatsApp: bajar un video de hasta 50 MB, subirlo y pedir el texto no cabe en los 30 s del
 * webhook. Corre en /api/internal/asistente/redes/proponer (maxDuration 300), autenticada con un HMAC del
 * borrador y del media_id que solo sirve para ese par.
 */

const secreto = () => process.env.ADMIN_JWT_SECRET || null;
const ID = /^[0-9a-f-]{36}$/i;
const MEDIA = /^[\w-]{1,64}$/;

export function tokenPropuesta(id: string, mediaId: string, secret: string): string {
  return createHmac("sha256", secret).update(`asistente-redes-proponer:${id}:${mediaId}`).digest("base64url");
}

export function verificarTokenPropuesta(id: string, mediaId: string, token: string, secret: string | null = secreto()): boolean {
  if (!secret || !token || !ID.test(id) || !MEDIA.test(mediaId)) return false;
  const a = Buffer.from(tokenPropuesta(id, mediaId, secret));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pide la propuesta a la ruta interna. Devuelve si la aceptó (no espera la descarga ni a Haiku). */
export async function dispararPropuesta(id: string, mediaId: string): Promise<boolean> {
  const s = secreto();
  if (!s || !ID.test(id) || !MEDIA.test(mediaId)) return false;
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/api/internal/asistente/redes/proponer`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-propuesta-token": tokenPropuesta(id, mediaId, s) },
      body: JSON.stringify({ id, media: mediaId }),
      signal: AbortSignal.timeout(8_000),
    });
    return res.status === 202;
  } catch {
    return false;
  }
}
