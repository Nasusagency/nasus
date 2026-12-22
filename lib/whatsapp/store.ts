/**
 * Persistencia de conversaciones de WhatsApp.
 *
 * A diferencia del resto del proyecto, aquí SÍ se guarda contenido de mensajes
 * y el número del contacto: es lo que permite armar los tickets de solicitud.
 * Ese dato vive solo en Postgres con RLS activo (ver la migración), nunca en
 * logs de consola.
 *
 * Ninguna función de este módulo lanza: si la base falla, el webhook debe
 * seguir contestando al cliente. Los errores se reportan sin incluir contenido.
 */

import { createServiceClient } from "@/lib/supabase/service";
import type { ClienteContexto, Direccion, StoredMessage } from "./types";
import type { ConversationMode } from "./conversation-policy";
import { recordCrmActivity } from "@/lib/crm/service";

const TABLA_MENSAJES = "whatsapp_mensajes";
const TABLA_CLIENTES = "whatsapp_clientes";

/**
 * Inactividad que cierra una conversación. Con 24 h, escribir al día siguiente
 * abre un hilo nuevo, pero un intercambio con pausas de un par de horas sigue
 * contando como la misma conversación.
 */
const VENTANA_CONVERSACION_MS = 24 * 60 * 60_000;

/** Mensajes de historial que se mandan a Claude como contexto. */
export const HISTORIAL_MAX = 10;

function logError(scope: string, error: unknown): void {
  // Solo el mensaje de error: nunca el contenido ni el número.
  console.error(`[whatsapp/store] ${scope}:`, error instanceof Error ? error.message : String(error));
}

/**
 * Devuelve el `conversation_id` abierto del número, o uno nuevo si el último
 * mensaje quedó fuera de la ventana.
 */
export async function resolveConversationId(numero: string): Promise<string> {
  const supabase = createServiceClient();
  if (!supabase) return crypto.randomUUID();

  try {
    const { data, error } = await supabase
      .from(TABLA_MENSAJES)
      .select("conversation_id, created_at")
      .eq("numero", numero)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return crypto.randomUUID();

    const ultimo = new Date(data.created_at as string).getTime();
    if (Number.isNaN(ultimo) || Date.now() - ultimo > VENTANA_CONVERSACION_MS) {
      return crypto.randomUUID();
    }

    return data.conversation_id as string;
  } catch (err) {
    logError("resolveConversationId", err);
    return crypto.randomUUID();
  }
}

export async function saveMessage(params: {
  conversationId: string;
  numero: string;
  direccion: Direccion;
  contenido: string | null;
  mediaId?: string;
  mediaMime?: string;
  messageId?: string;
  senderType?: "contact" | "ai" | "human" | "system";
  adminActor?: string;
  deliveryStatus?: "received" | "pending" | "sent" | "failed";
  /** Id de Meta del mensaje enviado: con él llegan las palomitas (`registrarEntregas`). */
  waMessageId?: string | null;
  entregaError?: string | null;
  entregaDetalle?: string | null;
}): Promise<void> {
  const supabase = createServiceClient();
  if (!supabase) return;

  try {
    const { error } = await supabase.from(TABLA_MENSAJES).insert({
      conversation_id: params.conversationId,
      numero: params.numero,
      direccion: params.direccion,
      contenido: params.contenido,
      media_id: params.mediaId ?? null,
      media_mime: params.mediaMime ?? null,
      message_id: params.messageId ?? null,
      sender_type: params.senderType ?? (params.direccion === "entrante" ? "contact" : "ai"),
      admin_actor: params.adminActor ?? null,
      delivery_status: params.deliveryStatus ?? (params.direccion === "entrante" ? "received" : "sent"),
      wa_message_id: params.waMessageId ?? null,
      entrega_error: params.entregaError ?? null,
      entrega_detalle: params.entregaDetalle ?? null,
    });

    // 23505 = unique_violation sobre message_id: es un reintento de Meta que ya
    // se guardó. No es un fallo.
    if (error && error.code !== "23505") throw error;
    if (!error && params.direccion === "entrante" && params.messageId) {
      const { data: contact } = await supabase.from("whatsapp_leads").select("id").eq("numero", params.numero).maybeSingle();
      if (contact) await recordCrmActivity({ contactId: contact.id, eventType: "whatsapp_reply", actor: "system", metadata: { conversation_id: params.conversationId }, idempotencyKey: `whatsapp-reply:${params.messageId}` }, supabase);
    }
  } catch (err) {
    logError("saveMessage", err);
  }
}

/**
 * Modo que hereda una conversación nueva del mismo número. Una conversación nueva empieza cuando pasan 24 h
 * sin mensajes, pero si una persona tomó (o pausó) el hilo anterior y no lo cerró, el contacto sigue en sus
 * manos: sin esto la IA contestaba el siguiente «hola». Cerrada (resolved) o en IA = vuelve a la IA.
 */
async function modoHeredado(supabase: NonNullable<ReturnType<typeof createServiceClient>>, numero: string, excepto: string): Promise<ConversationMode> {
  const { data, error } = await supabase.from("whatsapp_conversations").select("mode,status")
    .eq("numero", numero).neq("conversation_id", excepto).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (error || !data) return "ai";
  return (data.mode === "human" || data.mode === "paused") && data.status !== "resolved" ? data.mode : "ai";
}

export async function ensureConversation(conversationId: string, numero: string): Promise<void> {
  const supabase = createServiceClient();
  if (!supabase) return;
  const ahora = new Date().toISOString();
  const { data: existe, error: errLectura } = await supabase.from("whatsapp_conversations").select("conversation_id").eq("conversation_id", conversationId).maybeSingle();
  if (errLectura) { logError("ensureConversation", errLectura); return; }
  if (existe) {
    const { error } = await supabase.from("whatsapp_conversations").update({ updated_at: ahora }).eq("conversation_id", conversationId);
    if (error) logError("ensureConversation", error);
    return;
  }
  const mode = await modoHeredado(supabase, numero, conversationId);
  const { error } = await supabase.from("whatsapp_conversations").upsert(
    { conversation_id: conversationId, numero, mode, updated_at: ahora },
    { onConflict: "conversation_id", ignoreDuplicates: true },
  );
  if (error) logError("ensureConversation", error);
}

/** Modo del hilo. Si la conversación aún no existe (primer mensaje tras 24 h), el que hereda del número. */
export async function getConversationMode(conversationId: string, numero?: string): Promise<ConversationMode> {
  const supabase = createServiceClient();
  if (!supabase) return "ai";
  const { data, error } = await supabase.from("whatsapp_conversations")
    .select("mode").eq("conversation_id", conversationId).maybeSingle();
  if (error) {
    logError("getConversationMode", error);
    return "ai";
  }
  if (data) return (data.mode as ConversationMode | undefined) ?? "ai";
  return numero ? modoHeredado(supabase, numero, conversationId).catch(() => "ai" as const) : "ai";
}

/** Últimos mensajes del hilo, del más antiguo al más reciente. */
export async function getHistorial(
  conversationId: string,
  limite = HISTORIAL_MAX,
): Promise<StoredMessage[]> {
  const supabase = createServiceClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from(TABLA_MENSAJES)
      .select("direccion, contenido, media_id, media_mime, created_at")
      .eq("conversation_id", conversationId)
      // Lo que no se entregó, la persona nunca lo leyó: no es parte de la charla.
      .neq("delivery_status", "failed")
      .order("created_at", { ascending: false })
      .limit(limite);

    if (error) throw error;
    // Se pide descendente para quedarse con los N más recientes; Claude los
    // necesita en orden cronológico.
    return ((data ?? []) as StoredMessage[]).reverse();
  } catch (err) {
    logError("getHistorial", err);
    return [];
  }
}

/** Filtro de PostgREST: con `neq` a secas se perderían también las filas sin autor. */
export const SIN_NOTICIERO = "admin_actor.is.null,admin_actor.neq.noticiero";

/** ¿La conversación ya tiene mensajes (sin contar los del noticiero, que no son plática de venta)? Falla cerrado: si no se puede leer, responde que sí. */
export async function tieneHistorial(conversationId: string): Promise<boolean> {
  const supabase = createServiceClient();
  if (!supabase) return true;
  const { count, error } = await supabase.from(TABLA_MENSAJES).select("id", { count: "exact", head: true }).eq("conversation_id", conversationId).or(SIN_NOTICIERO);
  return error ? true : (count ?? 0) > 0;
}

/**
 * Busca el número en la tabla de clientes. Devuelve null si no está dado de
 * alta o si está pausado (`activo = false`): ambos casos son modo demo.
 */
export async function getCliente(numero: string): Promise<ClienteContexto | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;

  try {
    const { data: contact, error: contactError } = await supabase
      .from("whatsapp_leads")
      .select("numero,nombre_empresa,resumen")
      .eq("numero", numero)
      .eq("lifecycle", "client")
      .maybeSingle();
    if (contactError && !contactError.message?.includes("lifecycle")) throw contactError;
    if (contact) return {
      numero_whatsapp: contact.numero,
      nombre_negocio: contact.nombre_empresa || "Cliente Nasus",
      contexto_negocio: contact.resumen || "Cliente activo de Nasus",
    };

    const { data, error } = await supabase
      .from(TABLA_CLIENTES)
      .select("numero_whatsapp, nombre_negocio, contexto_negocio")
      .eq("numero_whatsapp", numero)
      .eq("activo", true)
      .maybeSingle();

    if (error) throw error;
    return (data as ClienteContexto | null) ?? null;
  } catch (err) {
    logError("getCliente", err);
    return null;
  }
}
