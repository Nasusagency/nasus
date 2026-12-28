import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { manejarAsistente } from "./agente";
import type { Identidad } from "./sesion";

/** Largo máximo de un mensaje escrito en el chat del tablero (igual que lo que el agente lee de WhatsApp). */
export const CHAT_MAX = 1500;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

/**
 * Número de la persona que escribe en el chat del tablero. Sesión → su número; contraseña del dueño →
 * el primer dueño del espacio. El soporte de Nasus no habla por el negocio (null).
 */
export async function numeroDeIdentidad(espacioId: string, quien: Identidad): Promise<string | null> {
  if (quien.via === "soporte") return null;
  const q = db().from("asistente_miembros").select("numero,espacio_id").eq("espacio_id", espacioId);
  const { data, error } = quien.via === "sesion" && quien.miembroId
    ? await q.eq("id", quien.miembroId).maybeSingle()
    : await q.eq("rol", "dueno").order("created_at").limit(1).maybeSingle();
  if (error) throw new Error("asistente_chat_miembro");
  return (data as { numero: string } | null)?.numero ?? null;
}

/**
 * Chat del tablero: el mismo motor que WhatsApp (registrar, consultar, administrador IA con SÍ/NO,
 * DESHACER…), con los mismos topes, roles y módulos. La respuesta se devuelve aquí en vez de mandarse
 * por WhatsApp. No se guarda la conversación (solo el contexto corto de 30 min que ya usa el agente).
 */
export async function chatearWeb(numero: string, texto: string, porContrasena = false): Promise<string[] | null> {
  const respuestas: string[] = [];
  const atendido = await manejarAsistente({
    from: numero,
    text: texto.slice(0, CHAT_MAX),
    enviar: async (_to, t) => { respuestas.push(t); },
    // Con la CONTRASEÑA (que a veces se comparte con el equipo) no se enciende nada que gaste dinero.
    sinDinero: porContrasena,
    web: true,
  });
  return atendido ? respuestas : null;
}
