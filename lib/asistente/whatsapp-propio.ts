/**
 * Nasus Assistant · Tu propio número de WhatsApp (módulo «whatsapp_propio», Pro). Puro: sin red ni base.
 * Nasus es Tech Provider: el negocio conecta su número con el registro integrado de Meta y sus mensajes
 * llegan al mismo webhook que el 1602. Aquí se separan por phone_number_id y se arman las conversaciones.
 */
import type { WhatsAppChange, WhatsAppWebhookPayload } from "@/lib/whatsapp/types";
import { extraerEventosLlamada, type EventoLlamada } from "@/lib/whatsapp/llamadas-core";

export const GRAPH_VERSION_TP = "v23.0";
export const VENTANA_MS = 24 * 3_600_000;

export interface MensajeCliente { phoneNumberId: string; messageId: string; from: string; nombre: string | null; tipo: "texto" | "imagen" | "audio" | "documento" | "otro"; texto: string | null; mediaId?: string | null; mime?: string | null }

/**
 * Parte el webhook: lo del número de Nasus (o sin metadata, como antes) sigue el flujo de siempre;
 * lo de números de negocios conectados va aparte. Sin `nasusPnid` configurado, todo es de Nasus.
 */
export interface LlamadasCliente { phoneNumberId: string; eventos: EventoLlamada[] }

export function separarPayload(payload: WhatsAppWebhookPayload, nasusPnid: string | undefined): { nasus: WhatsAppWebhookPayload; clientes: MensajeCliente[]; llamadas: LlamadasCliente[] } {
  if (!nasusPnid) return { nasus: payload, clientes: [], llamadas: [] };
  const clientes: MensajeCliente[] = [];
  const llamadas: LlamadasCliente[] = [];
  const entry = (payload.entry ?? []).map((e) => {
    const propios: WhatsAppChange[] = [];
    for (const ch of e.changes ?? []) {
      const pnid = ch.value?.metadata?.phone_number_id;
      if (!pnid || pnid === nasusPnid) { propios.push(ch); continue; }
      if (!/^\d{5,25}$/.test(pnid)) continue;
      // Llamadas al número del negocio: van a sus propias tablas, nunca a las del 1602.
      if (ch.field === "calls") {
        const eventos = extraerEventosLlamada({ entry: [{ changes: [ch] }] });
        if (eventos.length) llamadas.push({ phoneNumberId: pnid, eventos });
        continue;
      }
      const nombres = new Map((ch.value?.contacts ?? []).map((c) => [c.wa_id ?? "", c.profile?.name ?? ""]));
      for (const m of ch.value?.messages ?? []) {
        if (!m?.id || !m.from || !/^\d{8,15}$/.test(m.from)) continue;
        const tipo = m.type === "text" ? "texto" : m.type === "image" ? "imagen" : m.type === "audio" ? "audio" : m.type === "document" ? "documento" : "otro";
        const texto = m.type === "text" ? m.text?.body ?? null : m.type === "image" ? m.image?.caption ?? null : null;
        // Fotos y audios: solo la referencia de Meta; el archivo se baja al momento con el token del negocio.
        const media = m.type === "image" ? m.image : m.type === "audio" ? m.audio : undefined;
        const mediaId = media?.id && /^[\w-]{1,64}$/.test(media.id) ? media.id : null;
        clientes.push({ phoneNumberId: pnid, messageId: m.id.slice(0, 128), from: m.from, nombre: nombres.get(m.from)?.slice(0, 80) || null, tipo, texto: texto ? texto.slice(0, 4096) : null, mediaId, mime: mediaId ? (media?.mime_type ?? "").slice(0, 80) || null : null });
      }
    }
    return { ...e, changes: propios };
  });
  return { nasus: { ...payload, entry }, clientes, llamadas };
}

export interface FilaMensaje { id?: string; contacto: string; nombre: string | null; direccion: "entrante" | "saliente"; tipo: string; texto: string | null; created_at: string; enviado_por?: string | null; media_id?: string | null; transcripcion?: string | null }
export interface Conversacion { contacto: string; nombre: string | null; ultimo: FilaMensaje; sinResponder: number; ventanaAbierta: boolean }

/** ¿Se le puede escribir texto libre? Solo dentro de 24 h desde su último mensaje (regla de Meta). */
export function ventanaAbierta(mensajes: FilaMensaje[], ahora: Date = new Date()): boolean {
  // Una llamada no abre la ventana de mensajes: solo cuenta lo que el cliente escribió.
  const ultimoEntrante = mensajes.filter((m) => m.direccion === "entrante" && m.tipo !== "llamada").reduce((max, m) => Math.max(max, Date.parse(m.created_at)), 0);
  return ultimoEntrante > 0 && ahora.getTime() - ultimoEntrante < VENTANA_MS;
}

/** Lista de conversaciones, la más reciente primero. `mensajes` puede venir en cualquier orden. */
export function agruparConversaciones(mensajes: FilaMensaje[], ahora: Date = new Date()): Conversacion[] {
  const por = new Map<string, FilaMensaje[]>();
  for (const m of mensajes) por.set(m.contacto, [...(por.get(m.contacto) ?? []), m]);
  return [...por.entries()].map(([contacto, ms]) => {
    const orden = [...ms].sort((a, b) => a.created_at.localeCompare(b.created_at));
    let sinResponder = 0;
    for (let i = orden.length - 1; i >= 0 && orden[i].direccion === "entrante"; i--) sinResponder++;
    return { contacto, nombre: orden.findLast((m) => m.nombre)?.nombre ?? null, ultimo: orden[orden.length - 1], sinResponder, ventanaAbierta: ventanaAbierta(orden, ahora) };
  }).sort((a, b) => b.ultimo.created_at.localeCompare(a.ultimo.created_at));
}

/** Texto de respuesta: plano, recortado; null si está vacío. */
export function limpiarRespuesta(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/\r/g, "").trim().slice(0, 4000);
  return t || null;
}

/** Número del contacto tal como lo manda Meta (solo dígitos). */
export const esContacto = (v: unknown): v is string => typeof v === "string" && /^\d{8,15}$/.test(v);

/** Aviso al dueño (por el 1602) cuando un cliente le escribe a su número. Sin el texto del cliente. */
export const textoAvisoDueno = (nombre: string | null, enlace: string) =>
  `💬 ${nombre ? `${nombre} te escribió` : "Un cliente te escribió"} a tu WhatsApp del negocio.\nResponde desde tu bandeja: ${enlace}`;


/** Línea que deja una llamada en el hilo de la bandeja. */
export function textoLlamada(direccion: "entrante" | "saliente", estado: string, duracionSeg: number | null): string {
  const dur = duracionSeg && duracionSeg > 0 ? ` · ${Math.floor(duracionSeg / 60)}:${String(duracionSeg % 60).padStart(2, "0")}` : "";
  if (direccion === "entrante") return estado === "terminada" ? `📞 Llamada recibida${dur}` : estado === "rechazada" ? "📞 Llamada rechazada" : "📞 Llamada perdida";
  return estado === "terminada" ? `📞 Llamaste${dur}` : estado === "fallida" ? "📞 La llamada no salió" : "📞 Llamaste · no contestó";
}
