/**
 * Tipos mínimos del payload de WhatsApp Cloud API (Graph v21).
 * Solo se modela lo que el webhook consume; el resto se ignora.
 */

export interface WhatsAppMediaObject {
  id?: string;
  mime_type?: string;
  caption?: string;
  /** Solo en documentos. */
  filename?: string;
}

export interface WhatsAppTextMessage {
  id: string;
  from: string;
  timestamp: string;
  type: string;
  text?: { body?: string };
  image?: WhatsAppMediaObject;
  /** Nota de voz o audio (lo usa solo Nasus Assistant). */
  audio?: WhatsAppMediaObject;
  /** Video (lo usa solo Nasus Assistant: publicarlo en redes). */
  video?: WhatsAppMediaObject;
  /** Archivo adjunto (lo usa solo Nasus Assistant: Excel o CSV para importar). */
  document?: WhatsAppMediaObject;
  /** Solo en el primer mensaje que llega desde un anuncio "clic a WhatsApp" de Meta. */
  referral?: WhatsAppAdReferral;
}

export interface WhatsAppAdReferral {
  source_url?: string;
  source_id?: string;
  source_type?: string;
  headline?: string;
  body?: string;
  ctwa_clid?: string;
}

export interface WhatsAppContact {
  wa_id?: string;
  profile?: { name?: string };
}

export interface WhatsAppValue {
  messaging_product?: string;
  metadata?: { phone_number_id?: string; display_phone_number?: string };
  contacts?: WhatsAppContact[];
  messages?: WhatsAppTextMessage[];
  statuses?: unknown[];
}

export interface WhatsAppChange {
  field?: string;
  value?: WhatsAppValue;
}

export interface WhatsAppEntry {
  id?: string;
  changes?: WhatsAppChange[];
}

export interface WhatsAppWebhookPayload {
  object?: string;
  entry?: WhatsAppEntry[];
}

/** Mensaje entrante ya normalizado. */
export interface IncomingMessage {
  messageId: string;
  from: string;
  /** Texto del mensaje, o el pie de foto si vino una imagen. */
  text: string;
  profileName?: string;
  /** Media id de Meta cuando el mensaje trae imagen. */
  mediaId?: string;
  mediaMime?: string;
  /** Media id de una nota de voz o audio. Solo lo usa Nasus Assistant; el flujo de Nasus la ignora como antes. */
  audioId?: string;
  audioMime?: string;
  /** Video (solo Nasus Assistant). */
  video?: { id: string; mime: string; pie: string };
  /** Documento adjunto. Solo lo usa Nasus Assistant (importar Excel); el flujo de Nasus lo ignora. */
  documento?: { id: string; mime: string; nombre: string };
  /** Anuncio de Meta que originó la conversación (si vino de uno). */
  adReferral?: AdReferral;
}

export interface AdReferral {
  adId: string | null;
  sourceType: string | null;
  sourceUrl: string | null;
  headline: string | null;
  body: string | null;
  ctwaClid: string | null;
}

// ─── Persistencia ─────────────────────────────────────────────────────────────

export type Direccion = "entrante" | "saliente";

/** Mensaje del historial tal como se lee de la base. */
export interface StoredMessage {
  direccion: Direccion;
  contenido: string | null;
  media_id: string | null;
  media_mime?: string | null;
  created_at: string;
}

// ─── Cliente con contexto ─────────────────────────────────────────────────────

export interface ClienteContexto {
  numero_whatsapp: string;
  nombre_negocio: string;
  contexto_negocio: string;
}

// ─── Ticket / solicitud formal ────────────────────────────────────────────────

export type Urgencia = "baja" | "media" | "alta";

/**
 * Lo que devuelve Claude al evaluar el mensaje. `es_solicitud_formal` en false
 * significa saludo o pregunta genérica: no se genera ticket.
 *
 * No incluye un texto de confirmación: la detección corre antes de responder,
 * así que el acuse lo redacta la respuesta principal y el cliente recibe un
 * solo mensaje.
 */
export interface DeteccionSolicitud {
  es_solicitud_formal: boolean;
  resumen: string;
  seccion_o_pagina: string;
  recomendacion_claude: string;
  urgencia: Urgencia;
}

/** Ticket completo que viaja por correo. */
export interface Ticket {
  cliente_numero: string;
  cliente_nombre: string;
  resumen: string;
  seccion_o_pagina: string;
  tiene_imagen: boolean;
  url_imagen: string;
  recomendacion_claude: string;
  urgencia: Urgencia;
  contexto_conversacion: string;
  /** Distingue prospecto en demo de cliente dado de alta en la tabla. */
  origen: "prospecto_demo" | "cliente_activo";
  nombre_negocio: string;
}
