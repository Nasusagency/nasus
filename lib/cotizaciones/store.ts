import "server-only";

import { randomBytes } from "node:crypto";
import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { createServiceClient } from "@/lib/supabase/service";
import { recordCrmActivity } from "@/lib/crm/service";
import { contextoInteracciones, type Interaccion } from "@/lib/crm/interacciones-core";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { buildLookupCandidates } from "@/lib/whatsapp/qa-reset-candidates";
import { dispararGeneracion } from "./disparo";
import {
  TERMINOS_DEFAULT, esPublica, faltantesParaAprobar, mxn, normalizarContenido, totalOpcion,
  type ContenidoCotizacion, type Cotizacion,
} from "./core";
import { ESQUEMA_COTIZACION, MODELO_COTIZADOR, SYSTEM_COTIZADOR, mensajeContexto, type ContextoLead } from "./prompt";

/**
 * Cotizaciones: alta, generación con Claude (Opus) y edición. Nada de esto escribe
 * PII en consola: los errores registran solo un código.
 */

export const COLUMNAS = "id,slug,contact_id,cliente,estado,origen,contexto,contenido,vigencia_dias,iva_pct,version,modelo,error_generacion,aceptada_opcion,aprobada_at,enviada_at,canales_envio,vista_at,vistas,respondio_at,cerrada_at,created_at,updated_at";

export function db() {
  const c = createServiceClient();
  if (!c) throw new Error("database_unavailable");
  return c;
}

export function mapear(r: Record<string, unknown>): Cotizacion {
  return { ...(r as unknown as Cotizacion), iva_pct: Number(r.iva_pct), canales_envio: (r.canales_envio as string[] | null) ?? [], vistas: Number(r.vistas ?? 0), contenido: normalizarContenido(r.contenido) };
}

export async function listarCotizaciones(): Promise<Cotizacion[]> {
  const { data } = await db().from("crm_cotizaciones").select(COLUMNAS).order("updated_at", { ascending: false }).limit(200);
  return (data ?? []).map(mapear);
}

export async function obtenerCotizacion(id: string): Promise<Cotizacion | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("crm_cotizaciones").select(COLUMNAS).eq("id", id).maybeSingle();
  return data ? mapear(data) : null;
}

/** Para /propuesta/<slug>: solo cotizaciones ya aprobadas. */
export async function cotizacionPublica(slug: string): Promise<Cotizacion | null> {
  if (!/^c-[A-Za-z0-9_-]{10,40}$/.test(slug)) return null;
  const c = createServiceClient();
  if (!c) return null;
  const { data } = await c.from("crm_cotizaciones").select(COLUMNAS).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const cot = mapear(data);
  return esPublica(cot.estado) ? cot : null;
}

export async function crearCotizacion(input: { contactId: string | null; cliente: string; contexto: string; origen?: Cotizacion["origen"] }): Promise<Cotizacion> {
  const { data, error } = await db().from("crm_cotizaciones").insert({
    slug: `c-${randomBytes(12).toString("base64url")}`,
    contact_id: input.contactId,
    cliente: input.cliente.trim().slice(0, 160),
    contexto: input.contexto.trim().slice(0, 8000),
    origen: input.origen ?? "manual",
    estado: "generando",
    contenido: { terminos: TERMINOS_DEFAULT },
  }).select(COLUMNAS).single();
  if (error || !data) throw new Error(`cotizacion_insert:${error?.code ?? "sin_fila"}`);
  if (input.contactId) {
    await recordCrmActivity({ contactId: input.contactId, eventType: "cotizacion_creada", actor: "system", metadata: { cotizacion_id: data.id, origen: input.origen ?? "manual" } }).catch(() => {});
  }
  return mapear(data);
}

/** Lead + últimos mensajes de su número, en orden cronológico. */
async function contextoDe(cot: Cotizacion): Promise<ContextoLead> {
  const ctx: ContextoLead = { cliente: cot.cliente, notas: cot.contexto };
  if (!cot.contact_id) return ctx;
  const { data: lead } = await db().from("whatsapp_leads")
    .select("numero,nombre_contacto,nombre_empresa,sector,problema_descrito,servicio_probable,resumen,datos_estructurados")
    .eq("id", cot.contact_id).maybeSingle();
  if (!lead) return ctx;
  const { data: filas } = await db().from("crm_interacciones").select("tipo,resultado,ocurrio_at,resumen,notas,acuerdos,siguiente_paso")
    .eq("contact_id", cot.contact_id).order("ocurrio_at", { ascending: false }).limit(10);
  const interacciones = contextoInteracciones((filas ?? []) as Pick<Interaccion, "tipo" | "resultado" | "ocurrio_at" | "resumen" | "notas" | "acuerdos" | "siguiente_paso">[]);
  if (interacciones) ctx.interacciones = interacciones;
  const { numero, ...resto } = lead as Record<string, unknown>;
  ctx.lead = resto;
  if (typeof numero === "string" && numero) {
    const { data: msgs } = await db().from("whatsapp_mensajes")
      .select("contenido,direccion,sender_type,created_at")
      .eq("numero", numero).order("created_at", { ascending: false }).limit(80);
    ctx.mensajes = (msgs ?? []).reverse().filter(m => m.contenido).map(m => ({
      quien: m.direccion === "entrante" ? "cliente" as const : m.sender_type === "human" ? "nasus" as const : "bot" as const,
      texto: String(m.contenido).slice(0, 1500),
      fecha: String(m.created_at).slice(0, 16).replace("T", " "),
    }));
  }
  return ctx;
}

/** Llama a Claude con salida estructurada. Devuelve el contenido ya normalizado. */
async function redactar(ctx: ContextoLead, previo: ContenidoCotizacion, ajuste?: string): Promise<ContenidoCotizacion> {
  const stream = getAnthropic().messages.stream({
    model: MODELO_COTIZADOR,
    max_tokens: 16000,
    system: [{ type: "text", text: SYSTEM_COTIZADOR, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: mensajeContexto(ctx, ajuste ? { actual: { ...previo, terminos: undefined, demos: undefined }, instruccion: ajuste } : undefined) }],
    output_config: { format: { type: "json_schema", schema: ESQUEMA_COTIZACION } },
  });
  const msg = await stream.finalMessage();
  registrarConsumo({ provider: "anthropic", model: MODELO_COTIZADOR, feature: ajuste ? "cotizador_ajuste" : "cotizador", ...usoAnthropic(msg.usage) });
  if ((msg.stop_reason as string) === "refusal") throw new Error("claude_refusal");
  if (msg.stop_reason === "max_tokens") throw new Error("claude_max_tokens");
  const texto = msg.content.filter(b => b.type === "text").map(b => (b as { text: string }).text).join("");
  let json: unknown;
  try { json = JSON.parse(texto); } catch { throw new Error("claude_json_invalido"); }
  // Términos y demos los pone Nasus, no la IA.
  return normalizarContenido({ ...(json as object), terminos: previo.terminos, demos: previo.demos }, previo);
}

/**
 * Genera (o ajusta, con `instruccion`) el contenido. Pensada para correr en after():
 * nunca lanza; deja la cotización en 'borrador' o, si era la primera vez y falló, en 'error'.
 */
export async function generarContenido(id: string, instruccion?: string): Promise<void> {
  const cot = await obtenerCotizacion(id).catch(() => null);
  if (!cot) return;
  try {
    const contenido = await redactar(await contextoDe(cot), cot.contenido, instruccion);
    await db().from("crm_cotizaciones").update({
      contenido, estado: "borrador", modelo: MODELO_COTIZADOR, error_generacion: null, updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (cot.origen !== "manual" && !cot.contenido.opciones.length) {
      const totales = contenido.opciones.map(o => `${o.clave} ${mxn(totalOpcion(o))}`).join(" · ");
      await avisarAdmin(
        `📝 Cotización lista para validar: ${cot.cliente}\n${contenido.titulo}${totales ? ` (${totales} + IVA, precios sugeridos)` : ""}\nRevisa precios, agrega la demo si hace falta y apruébala:\n${urlAdmin(id)}`,
        { motivo: "Cotización lista para validar", contacto: cot.cliente, enlace: urlAdmin(id) },
      );
    }
  } catch (err) {
    const codigo = err instanceof Error ? err.message.slice(0, 80) : "error";
    console.error(`[cotizador] generar_fallo ${codigo}`);
    await db().from("crm_cotizaciones").update({
      estado: cot.contenido.opciones.length ? "borrador" : "error", error_generacion: codigo, updated_at: new Date().toISOString(),
    }).eq("id", id);
    if (cot.origen !== "manual" && !cot.contenido.opciones.length) {
      await avisarAdmin(
        `⚠️ No pude redactar la cotización que pidió ${cot.cliente}. Ábrela para reintentar:\n${urlAdmin(id)}`,
        { motivo: "Cotización pendiente (falló la redacción)", contacto: cot.cliente, enlace: urlAdmin(id) },
      );
    }
  }
}

/** Tras este tiempo en 'generando', la redacción se da por perdida y se puede reintentar. */
export const GENERANDO_CADUCA_MS = 6 * 60_000;

/** Marca 'generando' antes de un ajuste: desde borrador, error o una redacción que se quedó colgada. */
export async function prepararAjuste(id: string): Promise<boolean> {
  const ahora = new Date();
  const upd = { estado: "generando", error_generacion: null, updated_at: ahora.toISOString() };
  const { data } = await db().from("crm_cotizaciones").update(upd).eq("id", id).in("estado", ["borrador", "error"]).select("id");
  if (data?.length) return true;
  const { data: colgada } = await db().from("crm_cotizaciones").update(upd).eq("id", id).eq("estado", "generando")
    .lt("updated_at", new Date(ahora.getTime() - GENERANDO_CADUCA_MS).toISOString()).select("id");
  return Boolean(colgada?.length);
}

export function urlAdmin(id: string): string {
  return `${(process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")}/admin/cotizaciones/${id}`;
}

const ABIERTAS = ["generando", "borrador", "aprobada", "enviada"];
const DIAS_DUPLICADO = 30;

const ETIQUETA_ORIGEN = {
  manual: "Solicitud del equipo de Nasus desde su IA del panel (resumen del equipo):",
  whatsapp: "Solicitud detectada por el asistente de WhatsApp (resumen del asistente, no de Nasus):",
  llamada: "Solicitud detectada en una llamada con el cliente (resumen de la IA a partir de la llamada):",
  reunion: "Solicitud detectada en una reunión con el cliente (resumen de la IA a partir de la reunión):",
} as const;

/**
 * Se detectó que el contacto quiere cotización y ya hay contexto (WhatsApp, llamada o reunión).
 * Crea el borrador (uno por lead cada 30 días mientras esté abierto) y arranca la redacción
 * en otra invocación. Nunca lanza.
 */
export async function solicitarCotizacion(input: { contactId: string; origen: keyof typeof ETIQUETA_ORIGEN; necesidad: string; detalles?: string[] }):
  Promise<{ ok: true; creada: boolean; id: string } | { ok: false; motivo: string }> {
  try {
    const c = db();
    const { data: lead } = await c.from("whatsapp_leads").select("id,nombre_contacto,nombre_empresa").eq("id", input.contactId).maybeSingle();
    if (!lead) return { ok: false, motivo: "sin_lead" };
    const desde = new Date(Date.now() - DIAS_DUPLICADO * 86_400_000).toISOString();
    const { data: abierta } = await c.from("crm_cotizaciones").select("id").eq("contact_id", lead.id)
      .in("estado", ABIERTAS).gte("created_at", desde).limit(1).maybeSingle();
    if (abierta) return { ok: true, creada: false, id: abierta.id };

    const detalles = (input.detalles ?? []).map(d => String(d).trim()).filter(Boolean).slice(0, 12);
    const contexto = [
      ETIQUETA_ORIGEN[input.origen],
      input.necesidad.trim().slice(0, 600),
      ...detalles.map(d => `- ${d.slice(0, 300)}`),
    ].join("\n");
    const cliente = (lead.nombre_empresa || lead.nombre_contacto || "Prospecto").trim();
    const cot = await crearCotizacion({ contactId: lead.id, cliente, contexto, origen: input.origen });
    if (!(await dispararGeneracion(cot.id))) {
      // La ruta interna no respondió: queda en 'generando' y el editor ofrece reintentar tras unos minutos.
      console.error("[cotizador] disparo_fallo");
      await avisarAdmin(
        `📝 ${cliente} necesita una cotización. No pude arrancar la redacción automática; ábrela y dale «Reintentar»:\n${urlAdmin(cot.id)}`,
        { motivo: "Cotización pendiente", contacto: cliente, enlace: urlAdmin(cot.id) },
      );
    }
    return { ok: true, creada: true, id: cot.id };
  } catch (err) {
    console.error(`[cotizador] solicitud_fallo ${err instanceof Error ? err.message.slice(0, 60) : "error"}`);
    return { ok: false, motivo: "error" };
  }
}

/** El agente de WhatsApp pide la cotización con el número del contacto. */
export async function solicitarDesdeWhatsapp(input: { numero: string; necesidad: string; detalles?: string[] }):
  Promise<{ ok: true; creada: boolean } | { ok: false; motivo: string }> {
  try {
    const { data: lead } = await db().from("whatsapp_leads").select("id")
      .in("numero", buildLookupCandidates(input.numero)).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (!lead) return { ok: false, motivo: "sin_lead" };
    const r = await solicitarCotizacion({ contactId: lead.id, origen: "whatsapp", necesidad: input.necesidad, detalles: input.detalles });
    return r.ok ? { ok: true, creada: r.creada } : r;
  } catch {
    console.error("[cotizador] solicitud_fallo error");
    return { ok: false, motivo: "error" };
  }
}

export type ResultadoEdicion = { ok: true; cotizacion: Cotizacion } | { ok: false; status: number; error: string };

/** Guarda cambios del editor. Solo en borrador. */
export async function guardarCotizacion(id: string, cambios: { cliente?: string; contenido?: unknown; vigencia_dias?: number; iva_pct?: number; contexto?: string }): Promise<ResultadoEdicion> {
  const cot = await obtenerCotizacion(id);
  if (!cot) return { ok: false, status: 404, error: "No existe." };
  if (cot.estado !== "borrador" && cot.estado !== "error") return { ok: false, status: 409, error: "Solo se edita en borrador. Usa «Editar de nuevo»." };
  const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (cambios.contenido !== undefined) upd.contenido = normalizarContenido(cambios.contenido, cot.contenido);
  if (typeof cambios.cliente === "string" && cambios.cliente.trim()) upd.cliente = cambios.cliente.trim().slice(0, 160);
  if (typeof cambios.contexto === "string") upd.contexto = cambios.contexto.slice(0, 8000);
  if (Number.isInteger(cambios.vigencia_dias) && cambios.vigencia_dias! >= 1 && cambios.vigencia_dias! <= 90) upd.vigencia_dias = cambios.vigencia_dias;
  if (typeof cambios.iva_pct === "number" && cambios.iva_pct >= 0 && cambios.iva_pct <= 30) upd.iva_pct = cambios.iva_pct;
  const { data, error } = await db().from("crm_cotizaciones").update(upd).eq("id", id).select(COLUMNAS).single();
  if (error || !data) return { ok: false, status: 500, error: "No se pudo guardar." };
  return { ok: true, cotizacion: mapear(data) };
}

/** Aprobar congela el documento y lo publica en /propuesta/<slug>. "Editar de nuevo" lo regresa a borrador (versión +1). */
export async function cambiarEstado(id: string, accion: "aprobar" | "editar"): Promise<ResultadoEdicion> {
  const cot = await obtenerCotizacion(id);
  if (!cot) return { ok: false, status: 404, error: "No existe." };
  const ahora = new Date().toISOString();
  if (accion === "aprobar") {
    if (cot.estado !== "borrador") return { ok: false, status: 409, error: "Solo se aprueba un borrador." };
    const faltan = faltantesParaAprobar(cot.contenido);
    if (faltan.length) return { ok: false, status: 400, error: faltan.join(" ") };
    const { data } = await db().from("crm_cotizaciones").update({ estado: "aprobada", aprobada_at: ahora, updated_at: ahora })
      .eq("id", id).eq("estado", "borrador").select(COLUMNAS).maybeSingle();
    if (!data) return { ok: false, status: 409, error: "Cambió mientras tanto; recarga." };
    if (cot.contact_id) await recordCrmActivity({ contactId: cot.contact_id, eventType: "cotizacion_aprobada", actor: "human", metadata: { cotizacion_id: id, version: cot.version } }).catch(() => {});
    return { ok: true, cotizacion: mapear(data) };
  }
  if (cot.estado !== "aprobada") return { ok: false, status: 409, error: "Solo una cotización aprobada y aún no enviada vuelve a borrador." };
  const { data } = await db().from("crm_cotizaciones").update({ estado: "borrador", aprobada_at: null, version: cot.version + 1, updated_at: ahora })
    .eq("id", id).eq("estado", "aprobada").select(COLUMNAS).maybeSingle();
  if (!data) return { ok: false, status: 409, error: "Cambió mientras tanto; recarga." };
  return { ok: true, cotizacion: mapear(data) };
}
