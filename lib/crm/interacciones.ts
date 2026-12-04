import "server-only";

import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { recordCrmActivity } from "@/lib/crm/service";
import { createServiceClient } from "@/lib/supabase/service";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import {
  ESQUEMA_RESUMEN, SYSTEM_RESUMEN, convieneResumir, normalizarResumen, validarInteraccion,
  type Interaccion,
} from "./interacciones-core";

/**
 * Llamadas y reuniones (tabla crm_interacciones, migraciones 0034–0035).
 * Las notas pueden traer PII: solo service role y nunca en consola (los errores
 * registran solo un código).
 */

const MODELO_RESUMEN = "claude-haiku-5-5";
const COLUMNAS = "id,contact_id,tipo,resultado,medio,ocurrio_at,duracion_min,notas,resumen,acuerdos,siguiente_paso,siguiente_at,resumen_modelo,recordatorio_enviado_at,created_at,updated_at";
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
 * Resume las notas con Haiku 5.5. Pensada para after(): nunca lanza.
 * No pisa el siguiente paso si la persona ya escribió uno.
 */
export async function resumirInteraccion(id: string): Promise<void> {
  try {
    const c = db();
    const { data } = await c.from("crm_interacciones").select(COLUMNAS).eq("id", id).maybeSingle();
    const i = data as Interaccion | null;
    if (!i || !convieneResumir(i)) return;
    const { data: lead } = await c.from("whatsapp_leads").select("nombre_empresa,sector,problema_descrito,servicio_probable").eq("id", i.contact_id).maybeSingle();
    const msg = await getAnthropic().messages.create({
      model: MODELO_RESUMEN,
      max_tokens: 1500,
      thinking: { type: "disabled" },
      system: SYSTEM_RESUMEN,
      messages: [{
        role: "user",
        content: `<datos_del_lead>\n${JSON.stringify(lead ?? {}, null, 2)}\n</datos_del_lead>\n\n<${i.tipo}>\n${i.notas}\n</${i.tipo}>\n\nResume esta ${i.tipo === "reunion" ? "reunión" : "llamada"}.`,
      }],
      output_config: { format: { type: "json_schema", schema: ESQUEMA_RESUMEN } },
    });
    registrarConsumo({ provider: "anthropic", model: MODELO_RESUMEN, feature: "crm_interaccion_resumen", ...usoAnthropic(msg.usage) });
    if ((msg.stop_reason as string) === "refusal" || msg.stop_reason === "max_tokens") throw new Error(`claude_${msg.stop_reason}`);
    const texto = msg.content.filter(b => b.type === "text").map(b => (b as { text: string }).text).join("");
    const r = normalizarResumen(JSON.parse(texto));
    await c.from("crm_interacciones").update({
      resumen: r.resumen || null,
      acuerdos: r.acuerdos,
      ...(i.siguiente_paso ? {} : { siguiente_paso: r.siguiente_paso || null }),
      resumen_modelo: MODELO_RESUMEN,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
  } catch (err) {
    console.error(`[interacciones] resumen_fallo ${err instanceof Error ? err.message.slice(0, 40) : "error"}`);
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
