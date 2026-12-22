/**
 * Avisos por WhatsApp al número de administrador cuando alguien espera a una
 * persona: primer mensaje de una conversación, pidió asesor, alta intención
 * (quiere cotizar) o escribió en un chat que ya tomó una persona.
 *
 * - Aviso inmediato al abrirse (o al subir de importancia).
 * - Recordatorios si nadie responde desde /admin/whatsapp: a los 5 min y luego
 *   cada 5 h, hasta 20 h (después la ventana de 24 h de WhatsApp se cierra).
 *   El primer mensaje de una conversación solo avisa una vez: el bot ya atiende.
 * - Se cierra solo en cuanto una persona manda un mensaje en esa conversación.
 *
 * La tabla no guarda PII (solo conversation_id). El texto del aviso sí lleva
 * nombre, número y el último mensaje, porque va al propio administrador; nunca
 * se escribe en consola.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";
import { sendWhatsAppTemplate, sendWhatsAppText } from "@/lib/whatsapp/client";
import { normalizePhoneNumber } from "@/lib/whatsapp/groq-allowlist";
import { tituloTurno, type EstadoEspacio } from "@/lib/whatsapp/identidad";
import { enviarYGuardar } from "@/lib/whatsapp/entrega-store";
import { ensureConversation, resolveConversationId, SIN_NOTICIERO } from "@/lib/whatsapp/store";
import { buildLookupCandidates } from "@/lib/whatsapp/qa-reset-candidates";

export type MotivoAviso = "nuevo_contacto" | "sin_respuesta" | "pidio_asesor" | "alta_intencion";

const TABLA = "whatsapp_avisos_admin";
const MIN = 60_000;
const HORA = 60 * MIN;

export const PRIMER_RECORDATORIO_MS = 5 * MIN;
export const INTERVALO_RECORDATORIO_MS = 5 * HORA;
export const TOPE_RECORDATORIOS_MS = 20 * HORA;
/** Margen para no tratar como abierta una ventana de 24 h a punto de cerrarse. */
const VENTANA_ADMIN_MS = 23.5 * HORA;

const PRIORIDAD: Record<MotivoAviso, number> = {
  nuevo_contacto: 1,
  sin_respuesta: 2,
  pidio_asesor: 3,
  alta_intencion: 3,
};

const ETIQUETA: Record<MotivoAviso, string> = {
  nuevo_contacto: "Nuevo mensaje",
  sin_respuesta: "Te escribieron en un chat que tomaste",
  pidio_asesor: "Pidió hablar con un asesor",
  alta_intencion: "Quiere cotizar o avanzar",
};

export function conRecordatorios(motivo: MotivoAviso): boolean {
  return motivo !== "nuevo_contacto";
}

export interface AvisoAbierto {
  id: string;
  conversation_id: string;
  motivo: MotivoAviso;
  desde: string;
  avisos_enviados: number;
  siguiente_aviso_en: string | null;
}

/** Qué hacer con un motivo nuevo dado el aviso abierto (si lo hay). */
export function planAviso(abierto: Pick<AvisoAbierto, "motivo"> | null, motivo: MotivoAviso): "crear" | "subir" | "ignorar" {
  if (!abierto) return "crear";
  return PRIORIDAD[motivo] > PRIORIDAD[abierto.motivo] ? "subir" : "ignorar";
}

/** Siguiente recordatorio tras enviar uno, o null si ya pasó el tope. */
export function siguienteRecordatorio(desde: Date, ahora: Date): Date | null {
  const siguiente = new Date(ahora.getTime() + INTERVALO_RECORDATORIO_MS);
  return siguiente.getTime() - desde.getTime() > TOPE_RECORDATORIOS_MS ? null : siguiente;
}

export function haceCuanto(desde: Date, ahora: Date): string {
  const min = Math.max(1, Math.round((ahora.getTime() - desde.getTime()) / MIN));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  return h === 1 ? "1 hora" : `${h} horas`;
}

export function textoAviso(p: {
  motivo: MotivoAviso;
  nombre: string | null;
  numero: string;
  ultimoMensaje: string | null;
  enlace: string;
  recordatorio: { desde: Date; ahora: Date } | null;
}): string {
  const titulo = p.recordatorio
    ? `⏰ *Sin respuesta desde hace ${haceCuanto(p.recordatorio.desde, p.recordatorio.ahora)}* · ${ETIQUETA[p.motivo].toLowerCase()}`
    : `🔔 *${ETIQUETA[p.motivo]}*`;
  const contacto = `${p.nombre?.trim() || "Sin nombre"} · +${p.numero}`;
  const mensaje = p.ultimoMensaje?.trim() ? `“${recortar(p.ultimoMensaje.trim(), 160)}”` : null;
  return [titulo, contacto, mensaje, "", `Responder: ${p.enlace}`].filter(l => l !== null).join("\n");
}

function recortar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

function logError(scope: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String((err as { message: unknown }).message) : "error";
  console.error(`[avisos-admin] ${scope}: ${msg}`);
}

function adminNumbers(): string[] {
  return Array.from(new Set((process.env.WHATSAPP_MASTER_ADMIN_NUMBERS ?? "")
    .split(",").map(normalizePhoneNumber).filter(Boolean)));
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
}

/** ¿Es un número del propio equipo? Nunca se le avisa de sí mismo. */
export function esNumeroAdmin(numero: string): boolean {
  return adminNumbers().includes(normalizePhoneNumber(numero));
}

async function conversacionDeAdmin(db: SupabaseClient, conversationId: string): Promise<boolean> {
  const { data } = await db.from("whatsapp_mensajes").select("numero").eq("conversation_id", conversationId).limit(1).maybeSingle();
  return !!data?.numero && esNumeroAdmin(data.numero as string);
}

/** Envía al admin y lo deja en su chat del inbox como «Aviso» (así se sabe qué se le mandó y cuándo). */
async function mandar(destino: string, texto: string, plantilla?: { nombre: string; idioma: string; variables: string[] }): Promise<void> {
  const conversationId = await resolveConversationId(destino);
  try {
    await enviarYGuardar(
      () => plantilla ? sendWhatsAppTemplate(destino, plantilla.nombre, plantilla.idioma, plantilla.variables) : sendWhatsAppText(destino, texto),
      { conversationId, numero: destino, direccion: "saliente", senderType: "system", adminActor: "aviso", contenido: plantilla ? `[Plantilla ${plantilla.nombre}] ${plantilla.variables.join(" · ")}`.slice(0, 4000) : texto },
    );
  } finally {
    await ensureConversation(conversationId, destino).catch(() => undefined);
  }
}

/**
 * Seguimiento mensaje por mensaje: qué escribió la persona y qué contestó la IA (ventas o asistente). Mientras sea
 * prospecto o esté en prueba; un cliente activo del asistente no se reenvía. Va como texto, gratis, dentro de las
 * 24 h desde tu último mensaje al 1602; fuera de ellas solo el primer mensaje, con plantilla. Nunca lanza.
 */
export async function avisarTurno(p: { conversationId: string; numero: string; quien: "ventas" | "asistente"; espacio: EstadoEspacio | null; dijo: string; respuesta: string; primero: boolean }): Promise<void> {
  const titulo = tituloTurno(p);
  if (!titulo || esNumeroAdmin(p.numero) || (!p.primero && process.env.WHATSAPP_AVISOS_CADA_MENSAJE === "false")) return;
  const db = createServiceClient();
  if (!db) return;
  try {
    const numero = normalizePhoneNumber(p.numero);
    const { data: lead } = await db.from("whatsapp_leads").select("nombre_contacto,nombre_empresa").in("numero", buildLookupCandidates(numero)).limit(1).maybeSingle();
    const nombre = [lead?.nombre_contacto, lead?.nombre_empresa].filter(Boolean).join(" · ") || "Sin nombre";
    const enlace = `${siteUrl()}/admin/whatsapp/${p.conversationId}`;
    const texto = [titulo, `${nombre} · +${numero}`, `Dijo: “${recortar(p.dijo.trim(), 300)}”`, p.respuesta.trim() ? `${p.quien === "ventas" ? "Ventas" : "Asistente"}: “${recortar(p.respuesta.trim(), 400)}”` : "⚠️ La IA no contestó", "", enlace].join("\n");
    for (const admin of adminNumbers()) {
      try {
        const ventana = await ventanaAdmin(db, admin);
        if (ventana.abierta) await mandar(ventana.destino, texto);
        else if (p.primero) await mandar(ventana.destino, texto, { ...plantillaAviso(), variables: [titulo.replace(/[*]/g, ""), `${nombre} +${numero}`, enlace] });
      } catch (err) { logError("avisarTurno", err); }
    }
  } catch (err) { logError("avisarTurno", err); }
}

const plantillaAviso = () => ({ nombre: process.env.WHATSAPP_AVISO_TEMPLATE || "aviso_contacto", idioma: process.env.WHATSAPP_AVISO_TEMPLATE_LANG || "es_MX" });

/** Alguien del asistente pidió a Nasus: el lead queda marcado para el filtro «Requiere humano». */
export async function marcarPideHumano(numero: string, motivo: "pidio_asesor" | "alta_intencion"): Promise<void> {
  const db = createServiceClient();
  if (!db) return;
  const { error } = await db.from("whatsapp_leads").update({ requiere_humano: true, razon_handoff: motivo === "alta_intencion" ? "Quiere cotizar (desde Nasus Assistant)" : "Pidió una persona (desde Nasus Assistant)" })
    .in("numero", buildLookupCandidates(normalizePhoneNumber(numero)));
  if (error) logError("marcarPideHumano", error);
}

/** ¿Una persona escribió en la conversación desde `desde`? */
async function respondido(db: SupabaseClient, conversationId: string, desde: string): Promise<boolean> {
  const { data, error } = await db.from("whatsapp_mensajes").select("id")
    .eq("conversation_id", conversationId).eq("direccion", "saliente").eq("sender_type", "human")
    // Una respuesta que no se entregó no cuenta como respuesta.
    .neq("delivery_status", "failed")
    .gte("created_at", desde).limit(1);
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

async function cerrar(db: SupabaseClient, id: string, motivo: "respondido" | "tope"): Promise<void> {
  const { error } = await db.from(TABLA).update({ cerrado_en: new Date().toISOString(), cerrado_motivo: motivo, siguiente_aviso_en: null })
    .eq("id", id).is("cerrado_en", null);
  if (error) throw error;
}

/** ¿Es el primer mensaje entrante de esta conversación? */
export async function esPrimerMensaje(conversationId: string): Promise<boolean> {
  const db = createServiceClient();
  if (!db) return false;
  const { count, error } = await db.from("whatsapp_mensajes").select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId).eq("direccion", "entrante").or(SIN_NOTICIERO);
  if (error) { logError("esPrimerMensaje", error); return false; }
  return (count ?? 0) <= 1;
}

/** ¿El lead de este número se marcó con alta intención a partir de `desde`? */
export async function altaIntencionDesde(numero: string, desde: Date): Promise<boolean> {
  const db = createServiceClient();
  if (!db) return false;
  const { data, error } = await db.from("whatsapp_leads").select("high_intent_detected_at")
    .in("numero", buildLookupCandidates(numero)).not("high_intent_detected_at", "is", null)
    .gte("high_intent_detected_at", desde.toISOString()).limit(1);
  if (error) { logError("altaIntencionDesde", error); return false; }
  return (data?.length ?? 0) > 0;
}

/**
 * Abre o sube de importancia el aviso de una conversación y avisa al admin
 * en el acto. Nunca lanza: un aviso fallido no debe frenar la respuesta. Devuelve si avisó ahora.
 */
export async function registrarAviso(conversationId: string, motivo: MotivoAviso): Promise<boolean> {
  const db = createServiceClient();
  if (!db || adminNumbers().length === 0) return false;
  try {
    if (await conversacionDeAdmin(db, conversationId)) return false;
    const { data: actual, error } = await db.from(TABLA)
      .select("id,conversation_id,motivo,desde,avisos_enviados,siguiente_aviso_en")
      .eq("conversation_id", conversationId).is("cerrado_en", null).maybeSingle();
    if (error) throw error;

    let abierto = actual as AvisoAbierto | null;
    if (abierto && await respondido(db, conversationId, abierto.desde)) {
      await cerrar(db, abierto.id, "respondido");
      abierto = null;
    }

    const plan = planAviso(abierto, motivo);
    if (plan === "ignorar") return false;

    const ahora = new Date();
    const siguiente = conRecordatorios(motivo) ? new Date(ahora.getTime() + PRIMER_RECORDATORIO_MS).toISOString() : null;
    if (plan === "subir" && abierto) {
      const { error: upErr } = await db.from(TABLA)
        .update({ motivo, desde: ahora.toISOString(), siguiente_aviso_en: siguiente, avisos_enviados: abierto.avisos_enviados + 1 })
        .eq("id", abierto.id).is("cerrado_en", null);
      if (upErr) throw upErr;
    } else {
      const { error: insErr } = await db.from(TABLA)
        .insert({ conversation_id: conversationId, motivo, desde: ahora.toISOString(), siguiente_aviso_en: siguiente, avisos_enviados: 1 });
      // 23505: otro mensaje del mismo contacto abrió el aviso al mismo tiempo.
      if (insErr?.code === "23505") return false;
      if (insErr) throw insErr;
    }

    await enviarAlAdmin(db, conversationId, motivo, null);
    return true;
  } catch (err) {
    logError("registrarAviso", err);
    return false;
  }
}

/** Envía los recordatorios vencidos. Lo llama el cron cada minuto. */
export async function procesarRecordatorios(ahora = new Date()): Promise<{ enviados: number; cerrados: number }> {
  const db = createServiceClient();
  if (!db) throw new Error("database_unavailable");
  const { data, error } = await db.from(TABLA)
    .select("id,conversation_id,motivo,desde,avisos_enviados,siguiente_aviso_en")
    .is("cerrado_en", null).lte("siguiente_aviso_en", ahora.toISOString())
    .order("siguiente_aviso_en", { ascending: true }).limit(25);
  if (error) throw error;

  let enviados = 0;
  let cerrados = 0;
  for (const aviso of (data ?? []) as AvisoAbierto[]) {
    try {
      if (await conversacionDeAdmin(db, aviso.conversation_id) || await respondido(db, aviso.conversation_id, aviso.desde)) {
        await cerrar(db, aviso.id, "respondido");
        cerrados++;
        continue;
      }
      const desde = new Date(aviso.desde);
      if (ahora.getTime() - desde.getTime() > TOPE_RECORDATORIOS_MS) {
        await cerrar(db, aviso.id, "tope");
        cerrados++;
        continue;
      }
      // Se reclama el turno antes de enviar: si dos ejecuciones coinciden,
      // solo la que cambia siguiente_aviso_en manda el recordatorio.
      const siguiente = siguienteRecordatorio(desde, ahora);
      const { data: reclamado, error: claimErr } = await db.from(TABLA)
        .update({ siguiente_aviso_en: siguiente?.toISOString() ?? null, avisos_enviados: aviso.avisos_enviados + 1 })
        .eq("id", aviso.id).eq("siguiente_aviso_en", aviso.siguiente_aviso_en as string).is("cerrado_en", null)
        .select("id");
      if (claimErr) throw claimErr;
      if (!reclamado?.length) continue;

      await enviarAlAdmin(db, aviso.conversation_id, aviso.motivo, { desde, ahora });
      enviados++;
    } catch (err) {
      logError("procesarRecordatorios", err);
    }
  }
  return { enviados, cerrados };
}

async function enviarAlAdmin(
  db: SupabaseClient,
  conversationId: string,
  motivo: MotivoAviso,
  recordatorio: { desde: Date; ahora: Date } | null,
): Promise<void> {
  const [{ data: conv }, { data: ultimo }] = await Promise.all([
    db.from("whatsapp_conversations").select("numero").eq("conversation_id", conversationId).maybeSingle(),
    db.from("whatsapp_mensajes").select("numero,contenido").eq("conversation_id", conversationId)
      .eq("direccion", "entrante").order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const numero = normalizePhoneNumber((conv?.numero ?? ultimo?.numero ?? "") as string);
  if (!numero) return;

  const { data: lead } = await db.from("whatsapp_leads").select("nombre_contacto,nombre_empresa")
    .in("numero", buildLookupCandidates(numero)).limit(1).maybeSingle();
  const nombre = [lead?.nombre_contacto, lead?.nombre_empresa].filter(Boolean).join(" · ") || null;
  const enlace = `${siteUrl()}/admin/whatsapp/${conversationId}`;
  const texto = textoAviso({ motivo, nombre, numero, ultimoMensaje: (ultimo?.contenido as string | null) ?? null, enlace, recordatorio });

  const motivoPlantilla = recordatorio
    ? `${ETIQUETA[motivo]} (sin respuesta desde hace ${haceCuanto(recordatorio.desde, recordatorio.ahora)})`
    : ETIQUETA[motivo];

  for (const admin of adminNumbers()) {
    try {
      const ventana = await ventanaAdmin(db, admin);
      if (ventana.abierta) {
        await mandar(ventana.destino, texto);
      } else {
        // Fuera de las 24 h Meta solo deja escribir con plantilla aprobada.
        await mandar(ventana.destino, texto, { ...plantillaAviso(), variables: [motivoPlantilla, `${nombre || "Sin nombre"} +${numero}`, enlace] });
      }
    } catch (err) {
      logError("enviarAlAdmin", err);
    }
  }
}

/**
 * La ventana de 24 h se abre cuando el admin le escribe al 1602. Se usa el
 * número tal como lo entrega Meta en su último mensaje (con o sin el 1 de México).
 */
async function ventanaAdmin(db: SupabaseClient, admin: string): Promise<{ abierta: boolean; destino: string }> {
  const { data } = await db.from("whatsapp_mensajes").select("numero,created_at")
    .in("numero", buildLookupCandidates(admin)).eq("direccion", "entrante")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!data) return { abierta: false, destino: admin };
  const edad = Date.now() - new Date(data.created_at as string).getTime();
  return { abierta: edad < VENTANA_ADMIN_MS, destino: data.numero as string };
}

/**
 * Aviso suelto al admin, fuera del ciclo de recordatorios (p. ej. «cotización lista
 * para validar»). Texto dentro de la ventana de 24 h; si no, la misma plantilla de avisos.
 */
export async function avisarAdmin(texto: string, plantilla: { motivo: string; contacto: string; enlace: string }): Promise<void> {
  const db = createServiceClient();
  if (!db) return;
  for (const admin of adminNumbers()) {
    try {
      const ventana = await ventanaAdmin(db, admin);
      if (ventana.abierta) await mandar(ventana.destino, texto);
      else await mandar(ventana.destino, texto, { ...plantillaAviso(), variables: [plantilla.motivo, plantilla.contacto, plantilla.enlace] });
    } catch (err) {
      logError("avisarAdmin", err);
    }
  }
}
