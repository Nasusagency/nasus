import "server-only";
import { sendWhatsAppTemplate, sendWhatsAppText } from "@/lib/whatsapp/client";
import { enviarYGuardar } from "@/lib/whatsapp/entrega-store";
import { ensureConversation, resolveConversationId } from "@/lib/whatsapp/store";

/**
 * Mensajes que el asistente manda por su cuenta (recordatorios, avisos, automatizaciones, borradores…).
 * Se envían igual que antes y además quedan en el inbox de Nasus (`whatsapp_mensajes`, «Automatización») con sus
 * palomitas o el motivo si no salieron, para ver todo lo que recibió cada negocio. Guardar nunca rompe el envío.
 */
async function enviarRegistrado(numero: string, contenido: string, enviar: () => Promise<string | null>): Promise<void> {
  const conversationId = await resolveConversationId(numero);
  try {
    await enviarYGuardar(enviar, { conversationId, numero, direccion: "saliente", contenido, senderType: "ai", adminActor: "automatizacion" });
  } finally {
    await ensureConversation(conversationId, numero).catch(() => undefined);
  }
}

export async function enviarTextoAsistente(numero: string, texto: string): Promise<void> {
  await enviarRegistrado(numero, texto, () => sendWhatsAppText(numero, texto));
}

export async function enviarPlantillaAsistente(numero: string, plantilla: string, idioma: string, variables: string[]): Promise<void> {
  await enviarRegistrado(numero, `[Plantilla ${plantilla}] ${variables.join(" · ")}`.slice(0, 4000), () => sendWhatsAppTemplate(numero, plantilla, idioma, variables));
}
