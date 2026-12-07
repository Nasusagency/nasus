import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Tokens de un solo propósito para artículos del asistente (HMAC del id con ADMIN_JWT_SECRET):
 * «generar» autentica la ruta interna que redacta; «vista» abre la vista previa del borrador.
 */
type Uso = "generar" | "vista";
const secreto = () => process.env.ADMIN_JWT_SECRET || null;

export function tokenArticulo(uso: Uso, id: string, secret: string | null = secreto()): string | null {
  return secret ? createHmac("sha256", secret).update(`asistente-articulo-${uso}:${id}`).digest("base64url") : null;
}

export function verificarTokenArticulo(uso: Uso, id: string, token: string, secret: string | null = secreto()): boolean {
  if (!secret || !token || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const a = Buffer.from(tokenArticulo(uso, id, secret) ?? "");
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
