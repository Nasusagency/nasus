/** Envío de mensajes salientes por WhatsApp Cloud API. */

import { errorDeRespuesta, idDeEnvio } from "./entrega";

const GRAPH_VERSION = "v21.0";

/** Límite de caracteres de un mensaje de texto en WhatsApp. */
const MAX_BODY_CHARS = 4096;

/**
 * Envía un mensaje de texto y devuelve el id de Meta (con él llegan las palomitas). Lanza un Error con código estable.
 * Nunca registra el cuerpo del mensaje (PII).
 */
export async function sendWhatsAppText(to: string, body: string): Promise<string | null> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneNumberId) {
    throw new Error("whatsapp_not_configured");
  }

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "text",
      text: {
        preview_url: false,
        body: body.slice(0, MAX_BODY_CHARS),
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    // Solo el código: el cuerpo del error de Graph puede repetir el mensaje enviado.
    throw errorDeRespuesta("whatsapp_send_failed", res.status, await res.json().catch(() => null));
  }
  return idDeEnvio(await res.json().catch(() => null));
}

/**
 * Envía una plantilla aprobada en Meta con parámetros de texto en el cuerpo.
 * Es la única forma de escribir a un número fuera de la ventana de 24 h.
 * Meta no acepta saltos de línea ni tabuladores en los parámetros.
 */
export async function sendWhatsAppTemplate(
  to: string,
  name: string,
  language: string,
  bodyParams: string[],
): Promise<string | null> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) throw new Error("whatsapp_not_configured");

  const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
      type: "template",
      template: {
        name,
        language: { code: language },
        components: [{
          type: "body",
          parameters: bodyParams.map(text => ({
            type: "text",
            text: text.replace(/[\n\r\t]+/g, " ").replace(/ {4,}/g, "   ").slice(0, 900) || "-",
          })),
        }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) throw errorDeRespuesta("whatsapp_template_failed", res.status, await res.json().catch(() => null));
  return idDeEnvio(await res.json().catch(() => null));
}
