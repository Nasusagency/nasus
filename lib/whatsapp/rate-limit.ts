import { permitirUso } from "@/lib/seguridad/limites";

/**
 * Límite por número (en la base, `lib/seguridad/limites.ts`) y deduplicación de reintentos de Meta (en memoria:
 * el webhook responde 200 de inmediato, así que casi no hay reintentos y descartar uno de más perdería un mensaje).
 */

// ─── Rate limit por número ────────────────────────────────────────────────────
//
// Dos cuotas según quién escribe:
//
// - Desconocidos (prospectos): 30/hora. Desde que esta línea recibe todo el tráfico
//   comercial del sitio y de Google Ads, 10 cortaba conversaciones reales de calificación.
//   Sigue siendo el freno de abuso y de costo de IA para un número público.
// - Clientes dados de alta: 100/hora. Un cliente describiendo varios ajustes
//   pasa de 10 sin problema, así que el límite bajo lo cortaría a media
//   conversación. No se les exenta del todo: el límite sigue siendo el tope
//   que evita que un bucle de mensajes queme el presupuesto de la API.

const RATE_LIMIT_DEMO = 30;
const RATE_LIMIT_CLIENTE = 100;
const RATE_LIMIT_WINDOW_MS = 60 * 60_000;

/**
 * @param esClienteActivo El número existe en `whatsapp_clientes` con
 *   `activo = true`. El webhook ya hizo esa consulta para elegir el system
 *   prompt, así que se pasa como parámetro en vez de repetirla aquí.
 */
export function checkRateLimit(phone: string, esClienteActivo = false): Promise<boolean> {
  // Mismo contador para los dos: si el número se da de alta a media ventana, se compara contra la cuota nueva.
  return permitirUso("whatsapp", phone, esClienteActivo ? RATE_LIMIT_CLIENTE : RATE_LIMIT_DEMO, RATE_LIMIT_WINDOW_MS);
}

// ─── Deduplicación de reintentos de Meta ──────────────────────────────────────
// Meta reenvía el webhook si no recibe 200 a tiempo. Sin esto, un reintento
// genera una segunda respuesta de Claude al mismo mensaje.
const SEEN_TTL_MS = 15 * 60_000;

const seenMessages = new Map<string, number>();

/** `true` la primera vez que se ve el id; `false` en reintentos. */
export function markMessageSeen(messageId: string): boolean {
  const now = Date.now();

  if (seenMessages.size > 1000) {
    for (const [id, at] of seenMessages) {
      if (now - at > SEEN_TTL_MS) seenMessages.delete(id);
    }
  }

  const previous = seenMessages.get(messageId);
  if (previous !== undefined && now - previous <= SEEN_TTL_MS) return false;

  seenMessages.set(messageId, now);
  return true;
}
