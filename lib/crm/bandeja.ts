import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { procesarInteraccion, registrarTranscripcion } from "./interacciones";

/**
 * Bandeja de transcripciones que llegaron solas (Meet, llamadas de WhatsApp) y no se
 * pudieron ligar a un lead. Al asignarla se registra como interacción y Haiku la procesa.
 */

const UUID = /^[0-9a-f-]{36}$/i;

export interface TranscripcionPendiente {
  id: string;
  fuente: "google_meet" | "whatsapp_llamada";
  titulo: string | null;
  ocurrio_at: string;
  duracion_min: number | null;
  correos: string[];
  texto: string;
}

export async function listarPendientes(): Promise<TranscripcionPendiente[]> {
  const db = createServiceClient();
  if (!db) return [];
  const { data } = await db.from("crm_transcripciones").select("id,fuente,titulo,ocurrio_at,duracion_min,correos,texto")
    .eq("estado", "pendiente").order("ocurrio_at", { ascending: false }).limit(50);
  return (data ?? []) as TranscripcionPendiente[];
}

export async function asignarTranscripcion(id: string, contactId: string, tipo: "reunion" | "llamada"):
  Promise<{ ok: true; interaccionId: string; procesar: () => Promise<void> } | { ok: false; status: number; error: string }> {
  if (!UUID.test(id) || !UUID.test(contactId)) return { ok: false, status: 400, error: "Datos inválidos." };
  const db = createServiceClient();
  if (!db) return { ok: false, status: 503, error: "Sin base de datos." };
  const { data: t } = await db.from("crm_transcripciones").select("id,fuente,ref_externa,ocurrio_at,duracion_min,texto,estado").eq("id", id).maybeSingle();
  if (!t || t.estado !== "pendiente") return { ok: false, status: 409, error: "Ya se asignó o descartó." };
  const { data: lead } = await db.from("whatsapp_leads").select("id").eq("id", contactId).maybeSingle();
  if (!lead) return { ok: false, status: 404, error: "No existe el lead." };
  const reg = await registrarTranscripcion({
    contactId, tipo, fuente: t.fuente, ref: t.ref_externa, texto: t.texto, ocurrioAt: t.ocurrio_at,
    duracionMin: t.duracion_min, medio: t.fuente === "google_meet" ? "meet" : "whatsapp",
  });
  if (!reg.ok) return reg;
  await db.from("crm_transcripciones").update({ estado: "asignada", interaccion_id: reg.data.id, updated_at: new Date().toISOString() }).eq("id", id);
  return { ok: true, interaccionId: reg.data.id, procesar: () => procesarInteraccion(reg.data.id) };
}

export async function descartarTranscripcion(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const db = createServiceClient();
  if (!db) return false;
  // Al descartar se borra el texto: no se guarda una transcripción que nadie va a usar.
  const { data } = await db.from("crm_transcripciones").update({ estado: "descartada", texto: "", correos: [], updated_at: new Date().toISOString() })
    .eq("id", id).eq("estado", "pendiente").select("id");
  return Boolean(data?.length);
}
