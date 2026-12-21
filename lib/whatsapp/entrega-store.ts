import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { codigoDeError, DESDE, type EventoEntrega } from "./entrega";
import { saveMessage } from "./store";

type Mensaje = Omit<Parameters<typeof saveMessage>[0], "deliveryStatus" | "waMessageId" | "entregaError" | "entregaDetalle">;

/**
 * Envía y deja el mensaje en el chat con el id de Meta, para ligarle después las palomitas. Si el envío falla
 * también queda, marcado como no entregado y con el motivo, y se relanza el error.
 */
export async function enviarYGuardar(enviar: () => Promise<string | null>, mensaje: Mensaje): Promise<void> {
  let waMessageId: string | null;
  try {
    waMessageId = await enviar();
  } catch (err) {
    const { error, detalle } = codigoDeError(err);
    await saveMessage({ ...mensaje, deliveryStatus: "failed", entregaError: error, entregaDetalle: detalle });
    throw err;
  }
  await saveMessage({ ...mensaje, deliveryStatus: "sent", waMessageId });
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** El aviso de Meta puede llegar antes de que terminemos de guardar el mensaje. */
const ESPERAS_MS = [0, 1_500, 4_000];

/** Guarda lo que Meta avisa de cada mensaje. Nunca lanza; en consola solo códigos. */
export async function registrarEntregas(eventos: EventoEntrega[]): Promise<void> {
  const db = createServiceClient();
  if (!db) return;
  let faltan = eventos;
  for (const ms of ESPERAS_MS) {
    if (!faltan.length) return;
    if (ms) await esperar(ms);
    const sinFila: EventoEntrega[] = [];
    for (const ev of faltan) {
      try {
        const { data, error } = await db.from("whatsapp_mensajes").select("id").eq("wa_message_id", ev.waMessageId).limit(1).maybeSingle();
        if (error) throw error;
        if (!data) { sinFila.push(ev); continue; }
        const { error: errEstado } = await db.from("whatsapp_mensajes").update({
          delivery_status: ev.estado,
          ...(ev.estado === "delivered" ? { entregado_at: ev.fecha } : {}),
          ...(ev.estado === "read" ? { leido_at: ev.fecha } : {}),
          ...(ev.estado === "failed" ? { entrega_error: ev.error, entrega_detalle: ev.detalle } : {}),
        }).eq("id", data.id).in("delivery_status", DESDE[ev.estado]);
        if (errEstado) throw errEstado;
      } catch (err) {
        console.error(`[whatsapp/entrega] ${(err as { code?: string })?.code ?? "error"}`);
      }
    }
    faltan = sinFila;
  }
}
