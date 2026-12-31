import "server-only";
import { createCipheriv, createECDH, createPrivateKey, hkdfSync, randomBytes, sign, type KeyObject } from "node:crypto";

/**
 * Avisos al celular o a la computadora con la página cerrada (Web Push). El texto sale cifrado para ese aparato (RFC 8291):
 * Google, Apple o Mozilla solo lo entregan, no lo pueden leer. La llave que nos identifica (VAPID) se calcula a partir de
 * ADMIN_JWT_SECRET, así que no hay que crear ni guardar otra. Nunca escribe en consola a quién ni qué se mandó.
 */
export type Aparato = { endpoint: string; p256dh: string; auth: string };
const CURVA = "prime256v1", u64 = (b: Uint8Array) => Buffer.from(b).toString("base64url");
const deriva = (secreto: Uint8Array | string, sal: Uint8Array | string, para: Uint8Array | string, n: number) => Buffer.from(hkdfSync("sha256", secreto, sal, para, n));

/** Solo se le manda a los servicios de avisos de los navegadores: la dirección la escribe quien se suscribe. */
const SERVICIOS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
export function servicioConocido(endpoint: string): boolean {
  try { const u = new URL(endpoint); return u.protocol === "https:" && !u.port && !u.username && !u.password && endpoint.length <= 1000 && SERVICIOS.some((r) => r.test(u.hostname)); } catch { return false; }
}
/** Lo que manda el navegador al aceptar los avisos; null si no sirve. */
export function leerAparato(x: unknown): Aparato | null {
  const s = x as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null, limpia = (v: unknown) => (typeof v === "string" ? v.replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_") : "");
  const endpoint = typeof s?.endpoint === "string" ? s.endpoint : "", p256dh = limpia(s?.keys?.p256dh), auth = limpia(s?.keys?.auth);
  return servicioConocido(endpoint) && /^B[A-Za-z0-9_-]{86}$/.test(p256dh) && /^[A-Za-z0-9_-]{22}$/.test(auth) ? { endpoint, p256dh, auth } : null;
}

let guardada: { de: string; publica: string; llave: KeyObject } | null = null;
function vapid(): { publica: string; llave: KeyObject } | null {
  const de = process.env.ADMIN_JWT_SECRET; if (!de) return null;
  if (guardada?.de === de) return guardada;
  // Casi cualquier número de 32 bytes sirve de llave; si uno no, se toma el siguiente.
  for (let i = 0; i < 8; i++) {
    const d = deriva(de, "nasus", `avisos-web:${i}`, 32), e = createECDH(CURVA);
    try { e.setPrivateKey(d); } catch { continue; }
    const q = e.getPublicKey();
    guardada = { de, publica: u64(q), llave: createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", d: u64(d), x: u64(q.subarray(1, 33)), y: u64(q.subarray(33)) } }) };
    return guardada;
  }
  return null;
}
/** La llave pública que el navegador necesita para suscribirse. */
export const llavePublica = (): string | null => vapid()?.publica ?? null;

/** Cifra un mensaje para un aparato (aes128gcm). `con` fija la llave y la sal solo en las pruebas. */
export function cifrar(texto: string, a: Pick<Aparato, "p256dh" | "auth">, con?: { privada: Buffer; sal: Buffer }): Buffer {
  const yo = createECDH(CURVA), suya = Buffer.from(a.p256dh, "base64url"), sal = con?.sal ?? randomBytes(16);
  if (con) yo.setPrivateKey(con.privada); else yo.generateKeys();
  const mia = yo.getPublicKey(), ikm = deriva(yo.computeSecret(suya), Buffer.from(a.auth, "base64url"), Buffer.concat([Buffer.from("WebPush: info\0"), suya, mia]), 32);
  const c = createCipheriv("aes-128-gcm", deriva(ikm, sal, "Content-Encoding: aes128gcm\0", 16), deriva(ikm, sal, "Content-Encoding: nonce\0", 12));
  const tam = Buffer.alloc(4); tam.writeUInt32BE(4096);
  return Buffer.concat([sal, tam, Buffer.from([mia.length]), mia, c.update(texto, "utf8"), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
}

/** La firma que nos identifica ante cada servicio. Se reusa unas horas: Apple pide no cambiarla más de una vez por hora. */
const firmas = new Map<string, { t: string; hasta: number }>();
function firma(v: { publica: string; llave: KeyObject }, destino: string): string {
  const aud = new URL(destino).origin, k = `${v.publica}|${aud}`, ahora = Date.now(), ya = firmas.get(k); if (ya && ya.hasta > ahora) return ya.t;
  const partes = [{ typ: "JWT", alg: "ES256" }, { aud, exp: Math.floor(ahora / 1000) + 12 * 3600, sub: "https://nasus.mx" }].map((x) => u64(Buffer.from(JSON.stringify(x)))).join(".");
  const t = `${partes}.${u64(sign("sha256", Buffer.from(partes), { key: v.llave, dsaEncoding: "ieee-p1363" }))}`;
  if (firmas.size > 50) firmas.clear(); firmas.set(k, { t, hasta: ahora + 6 * 3_600_000 }); return t;
}

/** Manda un aviso. "muerto" = ese aparato ya no existe o quitó el permiso: hay que borrarlo. */
export async function empujar(a: Aparato, datos: unknown, o: { segundos: number; urge?: boolean; tema?: string }): Promise<"ok" | "muerto" | "falla"> {
  const v = vapid(); if (!v || !servicioConocido(a.endpoint)) return "muerto";
  try {
    const r = await fetch(a.endpoint, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(6_000), body: new Uint8Array(cifrar(JSON.stringify(datos), a)),
      headers: { authorization: `vapid t=${firma(v, a.endpoint)}, k=${v.publica}`, "content-type": "application/octet-stream", "content-encoding": "aes128gcm", ttl: String(Math.max(1, Math.round(o.segundos))), urgency: o.urge ? "high" : "normal", ...(o.tema ? { topic: o.tema } : {}) },
    });
    if (r.ok) return "ok";
    // 404 y 410: ya no existe. Lo demás es pasajero o culpa nuestra, y la página se vuelve a suscribir sola al abrirse.
    if (r.status === 404 || r.status === 410) return "muerto";
    console.error("[push]", r.status); return "falla";
  } catch { console.error("[push] sin_respuesta"); return "falla"; }
}
