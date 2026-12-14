/** Estado del OAuth de redes (puro, con crypto de Node: solo servidor). */
import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ProveedorId } from "./redes";

/** Redes + la cuenta publicitaria de Meta (lanzar anuncios), que comparten el mismo regreso y cookie. */
export type ProveedorOAuth = ProveedorId | "meta_ads" | "mercadopago";

// ── Estado del OAuth ────────────────────────────────────────────────────────
// `state` (va al proveedor) = nonce.firma: no lleva nada del negocio. La cookie httpOnly lleva el resto
// firmado (espacio, miembro, proveedor, verificador PKCE, vencimiento) y solo regresa a nuestro callback.

export interface EstadoOAuth { n: string; e: string; m: string | null; p: ProveedorOAuth; v: string; x: number }
export const COOKIE_OAUTH = "nasus_redes_oauth";
export const MINUTOS_OAUTH = 10;

const hmac = (secreto: string, txt: string) => createHmac("sha256", secreto).update(txt).digest("base64url");
const igual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

export function nuevoEstado(secreto: string, datos: { espacioId: string; miembroId: string | null; proveedor: ProveedorOAuth }, ahora = Date.now()): { state: string; cookie: string; verificador: string } {
  if (!secreto) throw new Error("sin_secreto");
  const n = randomBytes(16).toString("base64url");
  const v = randomBytes(32).toString("base64url");
  const e: EstadoOAuth = { n, e: datos.espacioId, m: datos.miembroId, p: datos.proveedor, v, x: ahora + MINUTOS_OAUTH * 60_000 };
  const cuerpo = Buffer.from(JSON.stringify(e)).toString("base64url");
  return { state: `${n}.${hmac(secreto, `redes-state:${n}`)}`, cookie: `${cuerpo}.${hmac(secreto, `redes-cookie:${cuerpo}`)}`, verificador: v };
}

/** Valida state + cookie: misma firma, mismo nonce, mismo proveedor y sin vencer. */
export function leerEstado(secreto: string, state: string | null, cookie: string | undefined, proveedor: ProveedorOAuth, ahora = Date.now()): EstadoOAuth | null {
  if (!secreto || !state || !cookie) return null;
  const [n, fs] = state.split(".");
  const [cuerpo, fc] = cookie.split(".");
  if (!n || !fs || !cuerpo || !fc) return null;
  if (!igual(fs, hmac(secreto, `redes-state:${n}`)) || !igual(fc, hmac(secreto, `redes-cookie:${cuerpo}`))) return null;
  try {
    const e = JSON.parse(Buffer.from(cuerpo, "base64url").toString()) as EstadoOAuth;
    if (e.n !== n || e.p !== proveedor || typeof e.x !== "number" || e.x < ahora) return null;
    if (!/^[0-9a-f-]{36}$/.test(e.e) || typeof e.v !== "string") return null;
    return e;
  } catch { return null; }
}

export const desafioPkce = (verificador: string) => createHash("sha256").update(verificador).digest("base64url");
