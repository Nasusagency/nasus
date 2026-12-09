import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { accesoTablero, cookieTablero } from "./clave";
import { esRol, type Rol } from "./roles";

/**
 * Acceso por persona al tablero. El miembro le escribe TABLERO o ENTRAR a su asistente y recibe un enlace de un solo
 * uso (15 min); al tocar «Entrar» queda una cookie firmada con su id y su `sesion_version` (~400 días). Subir la versión
 * cierra sus sesiones. La contraseña del tablero (CONTRASEÑA) sigue funcionando como acceso del dueño.
 * Sin PII: el enlace guarda solo el hash del código; nunca en consola.
 */

export const ACCESO_MINUTOS = 15;
export const SESION_SEGUNDOS = 400 * 24 * 60 * 60;
export const cookieSesion = (token: string) => `nasus_sesion_${token.slice(0, 16)}`;

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

export function firmarSesion(token: string, miembroId: string, version: number, exp: number): string | null {
  const s = secreto();
  if (!s) return null;
  const base = `${miembroId}.${version}.${exp}`;
  return `${base}.${createHmac("sha256", s).update(`${token}:${base}`).digest("hex")}`;
}

/** Lee la cookie de sesión (firma y vigencia). No consulta la base. */
export function leerSesion(token: string, cookie: string | undefined, ahora = Date.now()): { miembroId: string; version: number } | null {
  const m = cookie?.match(/^([0-9a-f-]{36})\.(\d{1,9})\.(\d{10,13})\.([a-f0-9]{64})$/);
  if (!m) return null;
  const [, miembroId, v, exp] = m;
  if (Number(exp) * 1000 < ahora) return null;
  const esperada = firmarSesion(token, miembroId, Number(v), Number(exp));
  if (!esperada) return null;
  const a = Buffer.from(esperada.slice(-64), "hex"), b = Buffer.from(m[4], "hex");
  return a.length === b.length && timingSafeEqual(a, b) ? { miembroId, version: Number(v) } : null;
}

export interface Identidad { via: "sesion" | "clave" | "soporte"; rol: Rol; miembroId: string | null; nombre: string | null }

type Jar = { get(nombre: string): { value: string } | undefined };

/** ¿Quién está viendo el tablero? null = nadie (va el candado). */
export async function identificar(token: string, espacio: { id: string; tablero_clave_hash?: string | null }, jar: Jar): Promise<Identidad | null> {
  const s = leerSesion(token, jar.get(cookieSesion(token))?.value);
  if (s) {
    const { data } = await db().from("asistente_miembros").select("id,espacio_id,rol,nombre,sesion_version").eq("id", s.miembroId).maybeSingle();
    if (data && data.espacio_id === espacio.id && data.sesion_version === s.version && esRol(data.rol)) return { via: "sesion", rol: data.rol, miembroId: data.id, nombre: data.nombre ?? null };
  }
  if (espacio.tablero_clave_hash && accesoTablero(token, espacio.tablero_clave_hash, jar.get(cookieTablero(token))?.value)) return { via: "clave", rol: "dueno", miembroId: null, nombre: null };
  return null;
}

/** Enlace de un solo uso para entrar al tablero. */
export async function crearEnlaceAcceso(espacio: { id: string; token: string }, miembroId: string): Promise<string> {
  const codigo = randomBytes(24).toString("hex");
  const res = await db().from("asistente_accesos").insert({ espacio_id: espacio.id, miembro_id: miembroId, codigo_hash: sha(codigo), expira_at: new Date(Date.now() + ACCESO_MINUTOS * 60_000).toISOString() });
  if (res.error) throw new Error("asistente_acceso_escritura");
  return `${sitio()}/asistente/${espacio.token}/entrar?c=${codigo}`;
}

/** Canjea el enlace (una sola vez) y devuelve la cookie de sesión. */
export async function canjearAcceso(espacio: { id: string; token: string }, codigo: unknown): Promise<{ cookie: string } | null> {
  if (typeof codigo !== "string" || !/^[a-f0-9]{48}$/.test(codigo)) return null;
  const ahora = new Date().toISOString();
  const { data } = await db().from("asistente_accesos").update({ usado_at: ahora })
    .eq("codigo_hash", sha(codigo)).eq("espacio_id", espacio.id).is("usado_at", null).gt("expira_at", ahora).select("miembro_id").maybeSingle();
  if (!data) return null;
  const { data: m } = await db().from("asistente_miembros").select("id,espacio_id,sesion_version").eq("id", data.miembro_id).maybeSingle();
  if (!m || m.espacio_id !== espacio.id) return null;
  const cookie = firmarSesion(espacio.token, m.id, m.sesion_version, Math.floor(Date.now() / 1000) + SESION_SEGUNDOS);
  return cookie ? { cookie } : null;
}

/** Cierra las sesiones de una persona (o de todo el equipo si no se da miembro). */
export async function cerrarSesiones(espacioId: string, miembroId?: string): Promise<void> {
  let q = db().from("asistente_miembros").select("id,sesion_version").eq("espacio_id", espacioId);
  if (miembroId) q = q.eq("id", miembroId);
  const { data, error } = await q;
  if (error) throw new Error("asistente_sesion_lectura");
  for (const m of data ?? []) await db().from("asistente_miembros").update({ sesion_version: (m.sesion_version ?? 0) + 1 }).eq("id", m.id).eq("espacio_id", espacioId);
}

export async function cambiarRol(espacioId: string, miembroId: string, rol: Rol): Promise<"ok" | "ultimo_dueno" | "no_existe"> {
  const { data } = await db().from("asistente_miembros").select("id,rol").eq("espacio_id", espacioId);
  const lista = data ?? [];
  const m = lista.find((x) => x.id === miembroId);
  if (!m) return "no_existe";
  if (m.rol === "dueno" && rol !== "dueno" && lista.filter((x) => x.rol === "dueno").length <= 1) return "ultimo_dueno";
  const res = await db().from("asistente_miembros").update({ rol }).eq("id", miembroId).eq("espacio_id", espacioId);
  if (res.error) throw new Error("asistente_rol_escritura");
  return "ok";
}
