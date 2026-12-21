import "server-only";
import { sendWhatsAppTemplate, sendWhatsAppText } from "@/lib/whatsapp/client";
import { ensureConversation, resolveConversationId, saveMessage } from "@/lib/whatsapp/store";

/**
 * Mensajes que el asistente manda por su cuenta (recordatorios, avisos, automatizaciones, borradores…).
 * Se envían igual que antes y además quedan en el inbox de Nasus (`whatsapp_mensajes`, «Automatización»), para
 * ver todo lo que recibió cada negocio. Guardar nunca rompe el envío. Nunca en consola.
 */
async function registrar(numero: string, contenido: string): Promise<void> {
  try {
    const conversationId = await resolveConversationId(numero);
    await saveMessage({ conversationId, numero, direccion: "saliente", contenido, senderType: "ai", adminActor: "automatizacion" });
    await ensureConversation(conversationId, numero);
  } catch { /* el envío ya salió: el registro es mejor esfuerzo */ }
}

export async function enviarTextoAsistente(numero: string, texto: string): Promise<void> {
  await sendWhatsAppText(numero, texto);
  await registrar(numero, texto);
}

export async function enviarPlantillaAsistente(numero: string, plantilla: string, idioma: string, variables: string[]): Promise<void> {
  await sendWhatsAppTemplate(numero, plantilla, idioma, variables);
  await registrar(numero, `[Plantilla ${plantilla}] ${variables.join(" · ")}`.slice(0, 4000));
}
