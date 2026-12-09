import "server-only";

import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { recordCrmActivity } from "@/lib/crm/service";
import { resolveGroqStage } from "@/lib/crm/domain";
import { solicitarCotizacion } from "@/lib/cotizaciones/store";
import { createServiceClient } from "@/lib/supabase/service";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import {
  ESQUEMA_RESUMEN, SYSTEM_RESUMEN, cambiosDelLead, convieneResumir, limpiarTranscripcion, normalizarResumen, validarInteraccion,
  type FuenteInteraccion, type Interaccion, type MedioInteraccion, type TipoInteraccion,
} from "./interacciones-core";

/**
 * Llamadas y reuniones (tabla crm_interacciones, migraciones 0034–0035).
 * Las notas pueden traer PII: solo service role y nunca en consola (los errores
 * registran solo un código).
 */

const MODELO_RESUMEN = "claude-haiku-5-5";
const COLUMNAS = "id,contact_id,tipo,resultado,medio,ocurrio_at,duracion_min,notas,resumen,acuerdos,siguiente_paso,siguiente_at,resumen_modelo,recordatorio_enviado_at,fuente,cotizacion_id,lead_actualizado,created_at,updated_at";
const UUID = /^[0-9a-f-]{36}$/i;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("database_unavailable");
  return c;
}

function sitio(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
}

export async function listarInteracciones(contactId: string, limite = 50): Promise<Interaccion[]> {
  if (!UUID.test(contactId)) return [];
  const c = createServiceClient();
  if (!c) return [];
  const { data } = await c.from("crm_interacciones").select(COLUMNAS).eq("contact_id", contactId).order("ocurrio_at", { ascending: false }).limit(limite);
  return (data ?? []) as Interaccion[];
}

export type Resultado<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

export async function crearInteraccion(contactId: string, raw: unknown): Promise<Resultado<Interaccion>> {
  if (!UUID.test(contactId)) return { ok: false, status: 404, error: "No existe el contacto." };
  const v = validarInteraccion(raw);
  if (!v.ok) return { ok: false, status: 400, error: v.error };
  const c = db();
  const { data: lead } = await c.from("whatsapp_leads").select("id").eq("id", contactId).maybeSingle();
  if (!lead) return { ok: false, status: 404, error: "No existe el contacto." };
  const { data, error } = await c.from("crm_interacciones").insert({ contact_id: contactId, ...v.datos }).select(COLUMNAS).single();
  if (error || !data) {
    console.error(`[interacciones] alta_fallo code=${error?.code ?? "sin_fila"}`);
    return { ok: false, status: 500, error: "No se pudo guardar." };
  }
  await recordCrmActivity({
    contactId, eventType: v.datos.tipo === "reunion" ? "reunion_registrada" : "llamada_registrada", actor: "human",
    metadata: { interaccion_id: data.id, resultado: v.datos.resultado, duracion_min: v.datos.duracion_min },
  }).catch(() => {});
  return { ok: true, data: data as Interaccion };
}

/** Cambios desde el panel: resumen, acuerdos, siguiente paso/fecha o «hecho». */
export async function editarInteraccion(id: string, raw: unknown): Promise<Resultado<Interaccion>> {
  if (!UUID.test(id)) return { ok: false, status: 404, error: "No existe." };
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof r.resumen === "string") upd.resumen = r.resumen.trim().slice(0, 2000) || null;
  if (Array.isArray(r.acuerdos)) upd.acuerdos = r.acuerdos.map(a => String(a).trim().slice(0, 300)).filter(Boolean).slice(0, 12);
  if (typeof r.siguiente_paso === "string") upd.siguiente_paso = r.siguiente_paso.trim().slice(0, 500) || null;
  if (r.siguiente_at === null || r.siguiente_at === "") { upd.siguiente_at = null; upd.recordatorio_enviado_at = null; }
  else if (typeof r.siguiente_at === "string") {
    const d = new Date(r.siguiente_at);
    if (Number.isNaN(d.getTime())) return { ok: false, status: 400, error: "Fecha inválida." };
    upd.siguiente_at = d.toISOString();
    upd.recordatorio_enviado_at = null;
  }
  const { data, error } = await db().from("crm_interacciones").update(upd).eq("id", id).select(COLUMNAS).maybeSingle();
  if (error || !data) return { ok: false, status: error ? 500 : 404, error: "No se pudo guardar." };
  return { ok: true, data: data as Interaccion };
}

export async function borrarInteraccion(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { error, count } = await db().from("crm_interacciones").delete({ count: "exact" }).eq("id", id);
  return !error && (count ?? 0) > 0;
}

/**
 * Llega una transcripción completa (Meet, llamada de WhatsApp o asignada desde la bandeja):
 * se registra como interacción y se procesa. Idempotente por `ref`.
 */
export async function registrarTranscripcion(input: {
  contactId: string; tipo: TipoInteraccion; fuente: FuenteInteraccion; ref: string; texto: string;
  ocurrioAt: string; duracionMin: number | null; medio: MedioInteraccion | null;
}): Promise<Resultado<Interaccion>> {
  const c = db();
  const { data: previa } = await c.from("crm_interacciones").select(COLUMNAS).eq("ref_externa", input.ref).maybeSingle();
  if (previa) return { ok: true, data: previa as Interaccion };
  const { data, error } = await c.from("crm_interacciones").insert({
    contact_id: input.contactId, tipo: input.tipo, resultado: "realizada", medio: input.medio, fuente: input.fuente,
    ref_externa: input.ref, ocurrio_at: input.ocurrioAt, duracion_min: input.duracionMin, notas: limpiarTranscripcion(input.texto),
  }).select(COLUMNAS).single();
  if (error || !data) {
    console.error(`[interacciones] transcripcion_fallo code=${error?.code ?? "sin_fila"}`);
    return { ok: false, status: 500, error: "No se pudo guardar." };
  }
  await recordCrmActivity({
    contactId: input.contactId, eventType: input.tipo === "reunion" ? "reunion_registrada" : "llamada_registrada", actor: "system",
    metadata: { interaccion_id: data.id, fuente: input.fuente }, idempotencyKey: `interaccion:${input.ref}`,
  }).catch(() => {});
  return { ok: true, data: data as Interaccion };
}

/**
 * Haiku 5.5 lee las notas o la transcripción y: (1) resume, acuerdos y siguiente paso;
 * (2) actualiza el lead (nombre/empresa solo si estaban vacíos; problema, servicio, sector
 * y resumen vivo se refrescan) y avanza su etapa sin bajarla ni cerrar; (3) si quedó en
 * mandar cotización, crea el borrador (uno abierto por lead) y Opus lo redacta.
 * Pensada para after(): nunca lanza. Avisa al admin la primera vez que se procesa.
 */
export async function procesarInteraccion(id: string): Promise<void> {
  try {
    const c = db();
    const { data } = await c.from("crm_interacciones").select(COLUMNAS).eq("id", id).maybeSingle();
    const i = data as Interaccion | null;
    if (!i || !convieneResumir(i)) return;
    const primeraVez = !i.resumen_modelo;
    const { data: lead } = await c.from("whatsapp_leads")
      .select("id,nombre_contacto,nombre_empresa,sector,problema_descrito,servicio_probable,resumen,stage,lifecycle")
      .eq("id", i.contact_id).maybeSingle();
    if (!lead) return;
    const { id: _id, stage: _s, lifecycle: _l, ...datosLead } = lead;
    void _id; void _s; void _l;
    const msg = await getAnthropic().messages.create({
      model: MODELO_RESUMEN,
      max_tokens: 3000,
      thinking: { type: "disabled" },
      system: SYSTEM_RESUMEN,
      messages: [{
        role: "user",
        content: `<datos_del_lead>\n${JSON.stringify(datosLead, null, 2)}\n</datos_del_lead>\n\n<${i.tipo}>\n${i.notas}\n</${i.tipo}>\n\nProcesa esta ${i.tipo === "reunion" ? "reunión" : "llamada"}.`,
      }],
      output_config: { format: { type: "json_schema", schema: ESQUEMA_RESUMEN } },
    });
    registrarConsumo({ provider: "anthropic", model: MODELO_RESUMEN, feature: "crm_interaccion_resumen", ...usoAnthropic(msg.usage) });
    if ((msg.stop_reason as string) === "refusal" || msg.stop_reason === "max_tokens") throw new Error(`claude_${msg.stop_reason}`);
    const texto = msg.content.filter(b => b.type === "text").map(b => (b as { text: string }).text).join("");
    const r = normalizarResumen(JSON.parse(texto));

    // Lead: solo campos con cambio real; la etapa avanza, nunca baja ni cierra.
    const cambios: Record<string, unknown> = cambiosDelLead(lead, r.lead);
    const etapa = r.etapa_sugerida ? resolveGroqStage(lead.stage, r.etapa_sugerida, lead.lifecycle) : lead.stage;
    if (etapa !== lead.stage) cambios.stage = etapa;
    if (Object.keys(cambios).length) {
      await c.from("whatsapp_leads").update({ ...cambios, updated_at: new Date().toISOString() }).eq("id", lead.id);
      if (cambios.stage) {
        await recordCrmActivity({ contactId: lead.id, eventType: "stage_changed", actor: "system", oldValue: { stage: lead.stage }, newValue: { stage: etapa }, metadata: { interaccion_id: id }, idempotencyKey: `interaccion-stage:${id}:${etapa}` }, c).catch(() => {});
      }
    }

    let cotizacionId = i.cotizacion_id;
    let cotizacionNueva = false;
    if (r.cotizacion.pedir && !cotizacionId) {
      const s = await solicitarCotizacion({ contactId: lead.id, origen: i.tipo, necesidad: r.cotizacion.necesidad, detalles: r.cotizacion.detalles });
      if (s.ok) { cotizacionId = s.id; cotizacionNueva = s.creada; }
    }

    await c.from("crm_interacciones").update({
      resumen: r.resumen || null,
      acuerdos: r.acuerdos,
      ...(i.siguiente_paso ? {} : { siguiente_paso: r.siguiente_paso || null }),
      resumen_modelo: MODELO_RESUMEN,
      lead_actualizado: Object.keys(cambios).length ? cambios : null,
      cotizacion_id: cotizacionId,
      updated_at: new Date().toISOString(),
    }).eq("id", id);

    if (primeraVez && (i.fuente !== "manual" || cotizacionNueva)) {
      const quien = (lead.nombre_empresa || lead.nombre_contacto || "un contacto").trim();
      const enlace = `${sitio()}/admin/leads/${lead.id}`;
      const lineas = [
        `${i.tipo === "reunion" ? "🤝 Reunión" : "📞 Llamada"} con ${quien} registrada.`,
        r.resumen,
        r.siguiente_paso ? `→ ${r.siguiente_paso}` : "",
        cotizacionNueva ? "📝 Quedó en mandar cotización: ya la está redactando Claude; te aviso cuando esté lista para validar." : "",
        enlace,
      ].filter(Boolean);
      await avisarAdmin(lineas.join("\n"), { motivo: i.tipo === "reunion" ? "Reunión registrada" : "Llamada registrada", contacto: quien, enlace });
    }
  } catch (err) {
    console.error(`[interacciones] proceso_fallo ${err instanceof Error ? err.message.slice(0, 40) : "error"}`);
  }
}

/** Cron de avisos: manda por WhatsApp al admin los seguimientos que ya vencieron (una vez cada uno). */
export async function procesarSeguimientos(ahora = new Date()): Promise<{ enviados: number }> {
  const c = createServiceClient();
  if (!c) return { enviados: 0 };
  const { data } = await c.from("crm_interacciones").select("id,contact_id,tipo,siguiente_paso,siguiente_at")
    .lte("siguiente_at", ahora.toISOString()).gt("siguiente_at", new Date(ahora.getTime() - 86_400_000).toISOString())
    .is("recordatorio_enviado_at", null).limit(10);
  let enviados = 0;
  for (const s of data ?? []) {
    // Se reclama antes de enviar: si dos invocaciones coinciden, solo una avisa.
    const { data: reclamada } = await c.from("crm_interacciones").update({ recordatorio_enviado_at: ahora.toISOString() })
      .eq("id", s.id).is("recordatorio_enviado_at", null).select("id");
    if (!reclamada?.length) continue;
    const { data: lead } = await c.from("whatsapp_leads").select("nombre_empresa,nombre_contacto").eq("id", s.contact_id).maybeSingle();
    const quien = (lead?.nombre_empresa || lead?.nombre_contacto || "un contacto").trim();
    const enlace = `${sitio()}/admin/leads/${s.contact_id}`;
    await avisarAdmin(`⏰ Seguimiento pendiente con ${quien}: ${s.siguiente_paso || `retomar la ${s.tipo === "reunion" ? "reunión" : "llamada"}`}\n${enlace}`,
      { motivo: "Seguimiento pendiente", contacto: quien, enlace });
    enviados++;
  }
  return { enviados };
}
