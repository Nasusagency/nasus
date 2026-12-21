import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Límites de uso guardados en la base (`limites_uso`, migración 0090): valen para todas las instancias de Vercel y
 * no se reinician con un despliegue. Si la base no responde en 1.5 s, sigue el contador en memoria de esta instancia:
 * un fallo de Supabase nunca deja la ruta sin freno ni bloquea a todos.
 *
 * Privacidad: la clave es un HMAC de ruta + IP (o número) + día. Ni la IP ni el número se guardan o van a consola.
 * Funciona en Node y en Edge (Web Crypto).
 */
const ESPERA_MS = 1500;
const MAX_MEMORIA = 5000;

const memoria = new Map<string, { n: number; hasta: number }>();

/** Contador local. Público para probarlo sin base. */
export function tomarEnMemoria(clave: string, max: number, ventanaMs: number, ahora = Date.now()): boolean {
  if (memoria.size > MAX_MEMORIA) for (const [k, v] of memoria) if (ahora >= v.hasta) memoria.delete(k);
  const e = memoria.get(clave);
  if (!e || ahora >= e.hasta) { memoria.set(clave, { n: 1, hasta: ahora + ventanaMs }); return true; }
  if (e.n >= max) return false;
  e.n++;
  return true;
}

export async function claveLimite(ruta: string, sujeto: string, ahora = Date.now()): Promise<string> {
  const enc = new TextEncoder();
  const secreto = process.env.ADMIN_JWT_SECRET || "sin-secreto";
  const llave = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const dia = new Date(ahora).toISOString().slice(0, 10);
  const firma = new Uint8Array(await crypto.subtle.sign("HMAC", llave, enc.encode(`limite|${ruta}|${dia}|${sujeto}`)));
  return Array.from(firma.slice(0, 20), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** La IP que reporta Vercel (solo para derivar la clave). */
export const ipDe = (h: Headers): string =>
  h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "desconocida";

/** Cuenta un uso de `ruta` por `sujeto` y dice si todavía cabe en su tope. */
export async function permitirUso(ruta: string, sujeto: string, max: number, ventanaMs: number): Promise<boolean> {
  const clave = await claveLimite(ruta, sujeto);
  // Si esta instancia ya lo tiene bloqueado, no se gasta una consulta: un ataque no le pega a la base.
  if (!tomarEnMemoria(clave, max, ventanaMs)) return false;
  const supabase = createServiceClient();
  if (!supabase) return true;
  try {
    const { data, error } = await supabase
      .rpc("limite_tomar", { p_clave: clave, p_max: max, p_ventana_seg: Math.ceil(ventanaMs / 1000) })
      .abortSignal(AbortSignal.timeout(ESPERA_MS));
    if (error) { console.error("[limites]", error.code || "error"); return true; }
    return data !== false;
  } catch {
    console.error("[limites] sin_respuesta");
    return true;
  }
}
