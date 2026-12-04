import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * El webhook de WhatsApp tiene 30 s; Opus tarda 1–2 min. Por eso la redacción de una
 * cotización pedida desde WhatsApp corre en otra invocación (/api/internal/cotizaciones/generar,
 * maxDuration 300), autenticada con un HMAC del id que solo sirve para esa cotización.
 */

function secreto(): string | null {
  return process.env.ADMIN_JWT_SECRET || null;
}

export function tokenGeneracion(id: string, secret: string): string {
  return createHmac("sha256", secret).update(`cotizacion-generar:${id}`).digest("base64url");
}

export function verificarTokenGeneracion(id: string, token: string, secret: string | null = secreto()): boolean {
  if (!secret || !token || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const a = Buffer.from(tokenGeneracion(id, secret));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Pide la redacción a la ruta interna. Devuelve si la ruta la aceptó (no espera a Claude). */
export async function dispararGeneracion(id: string): Promise<boolean> {
  const s = secreto();
  if (!s) return false;
  // Dominio propio: las URLs *.vercel.app del despliegue tienen protección SSO.
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/api/internal/cotizaciones/generar`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-cotizacion-token": tokenGeneracion(id, s) },
      body: JSON.stringify({ id }),
      signal: AbortSignal.timeout(8_000),
    });
    return res.status === 202;
  } catch {
    return false;
  }
}
