import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { correoConDominio } from "./conexiones";

/**
 * Correo del negocio con SU dominio (ventas@sunegocio.com), sin que nadie toque Resend:
 * se da de alta el dominio con la API de Resend (misma llave de Nasus), se muestran los registros DNS
 * y, cuando el dueño los pone, se verifica solo. Verificado = sus correos salen de su dirección.
 * No se guarda nada sensible: el correo del negocio, el id del dominio en Resend y los registros (públicos).
 * Nunca PII en consola: solo códigos.
 */

export type EstadoDominio = "pendiente" | "verificado" | "fallido";
export interface RegistroDns { tipo: string; nombre: string; valor: string; prioridad: number | null; listo: boolean }
export interface CorreoDominio { correo: string; estado: EstadoDominio; registros: RegistroDns[]; revisadoAt: string | null }

const API = "https://api.resend.com/domains";
const REVISAR_CADA_MS = 10 * 60_000;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

export class ErrorDominio extends Error {
  constructor(public codigo: "invalido" | "gratuito" | "reservado" | "ocupado" | "no_configurado" | "resend", mensaje: string) { super(mensaje); }
}

async function resend(ruta: string, init?: { method?: string; body?: unknown }): Promise<{ ok: boolean; status: number; json: Record<string, unknown> | null }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new ErrorDominio("no_configurado", "El envío de correos no está configurado.");
  const res = await fetch(`${API}${ruta}`, {
    method: init?.method ?? "GET",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => null) as Record<string, unknown> | null;
  return { ok: res.ok, status: res.status, json };
}

const corto = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Solo lo que hace falta para mostrar los registros; nada de lo que mande Resend se interpreta como HTML. */
export function registrosDe(json: Record<string, unknown> | null): RegistroDns[] {
  const lista = Array.isArray(json?.records) ? json.records as Record<string, unknown>[] : [];
  return lista.slice(0, 12).map((r) => ({
    tipo: corto(r.type, 10),
    nombre: corto(r.name, 253),
    valor: corto(r.value, 1000),
    prioridad: typeof r.priority === "number" ? r.priority : null,
    listo: r.status === "verified",
  })).filter((r) => r.tipo && r.valor);
}

export function estadoDe(status: unknown): EstadoDominio {
  return status === "verified" ? "verificado" : status === "failed" ? "fallido" : "pendiente";
}

type Fila = { correo_remitente: string | null; correo_resend_id: string | null; correo_estado: EstadoDominio | null; correo_dns: RegistroDns[] | null; correo_revisado_at: string | null };

async function leer(espacioId: string): Promise<Fila | null> {
  const { data, error } = await db().from("asistente_espacios")
    .select("correo_remitente,correo_resend_id,correo_estado,correo_dns,correo_revisado_at").eq("id", espacioId).maybeSingle();
  if (error) throw new Error("asistente_correo_dominio_leer");
  return data as Fila | null;
}

async function guardar(espacioId: string, cambios: Record<string, unknown>) {
  const { error } = await db().from("asistente_espacios").update(cambios).eq("id", espacioId);
  if (error) throw new Error("asistente_correo_dominio_guardar");
}

function aVista(f: Fila | null): CorreoDominio | null {
  if (!f?.correo_remitente || !f.correo_estado) return null;
  return { correo: f.correo_remitente, estado: f.correo_estado, registros: f.correo_dns ?? [], revisadoAt: f.correo_revisado_at };
}

/** Da de alta el dominio del correo en Resend y guarda los registros DNS para mostrarlos. */
export async function iniciarDominio(espacioId: string, correoEntrada: unknown): Promise<CorreoDominio> {
  const c = correoConDominio(correoEntrada);
  if (c === "invalido") throw new ErrorDominio("invalido", "Revisa el correo (ej. ventas@tunegocio.com).");
  if (c === "gratuito") throw new ErrorDominio("gratuito", "Gmail, Hotmail y similares no permiten enviar a nombre de otro sistema. Usa uno con tu dominio, o lo usamos solo para recibir respuestas.");
  if (c === "reservado") throw new ErrorDominio("reservado", "Ese dominio no se puede usar.");
  const previa = await leer(espacioId);
  // Mismo dominio ya dado de alta: solo se cambia la dirección.
  if (previa?.correo_resend_id && previa.correo_remitente?.split("@")[1] === c.dominio) {
    await guardar(espacioId, { correo_remitente: c.correo });
    return (await revisarDominio(espacioId, true)) ?? { correo: c.correo, estado: "pendiente", registros: previa.correo_dns ?? [], revisadoAt: null };
  }
  if (previa?.correo_resend_id) await quitarDominio(espacioId);

  const r = await resend("", { method: "POST", body: { name: c.dominio } });
  if (!r.ok) {
    console.error(`[asistente/correo-dominio] alta ${r.status}`);
    if (r.status === 403 || r.status === 409 || r.status === 422) throw new ErrorDominio("ocupado", "Ese dominio ya está dado de alta en otro lado. Escríbenos y lo resolvemos.");
    throw new ErrorDominio("resend", "No se pudo dar de alta. Intenta en un rato.");
  }
  const id = corto(r.json?.id, 80);
  if (!id) throw new ErrorDominio("resend", "No se pudo dar de alta. Intenta en un rato.");
  const registros = registrosDe(r.json);
  const estado = estadoDe(r.json?.status);
  const ahora = new Date().toISOString();
  await guardar(espacioId, { correo_remitente: c.correo, correo_resend_id: id, correo_estado: estado, correo_dns: registros, correo_revisado_at: ahora });
  return { correo: c.correo, estado, registros, revisadoAt: ahora };
}

/**
 * Lee el estado del dominio en Resend. Con `verificar` pide antes a Resend que revise los DNS ahora.
 * Sin `verificar` y revisado hace menos de 10 min, devuelve lo guardado (al abrir la página no se golpea la API).
 */
export async function revisarDominio(espacioId: string, verificar = false): Promise<CorreoDominio | null> {
  const f = await leer(espacioId);
  if (!f?.correo_resend_id) return aVista(f);
  if (!verificar && (f.correo_estado === "verificado" || (f.correo_revisado_at && Date.now() - Date.parse(f.correo_revisado_at) < REVISAR_CADA_MS))) return aVista(f);
  if (verificar) {
    const v = await resend(`/${encodeURIComponent(f.correo_resend_id)}/verify`, { method: "POST" });
    if (!v.ok) console.error(`[asistente/correo-dominio] verificar ${v.status}`);
  }
  const g = await resend(`/${encodeURIComponent(f.correo_resend_id)}`);
  if (!g.ok) { console.error(`[asistente/correo-dominio] leer ${g.status}`); return aVista(f); }
  const cambios = { correo_estado: estadoDe(g.json?.status), correo_dns: registrosDe(g.json), correo_revisado_at: new Date().toISOString() };
  await guardar(espacioId, cambios);
  return aVista({ ...f, ...cambios });
}

/** Quita el dominio (en Resend y aquí). Sus correos vuelven a salir «vía Nasus». */
export async function quitarDominio(espacioId: string): Promise<void> {
  const f = await leer(espacioId);
  if (f?.correo_resend_id) {
    const r = await resend(`/${encodeURIComponent(f.correo_resend_id)}`, { method: "DELETE" }).catch(() => null);
    if (r && !r.ok && r.status !== 404) console.error(`[asistente/correo-dominio] quitar ${r.status}`);
  }
  await guardar(espacioId, { correo_remitente: null, correo_resend_id: null, correo_estado: null, correo_dns: null, correo_revisado_at: null });
}

/** La dirección desde la que salen los correos del negocio, solo si su dominio está verificado. */
export async function remitenteVerificado(espacioId: string): Promise<string | null> {
  const f = await leer(espacioId);
  return f?.correo_estado === "verificado" && f.correo_remitente ? f.correo_remitente : null;
}
