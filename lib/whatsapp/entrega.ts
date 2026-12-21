/**
 * Entrega de los mensajes que salen del 1602. Puro: sin red ni base.
 * Meta avisa en el webhook (`statuses`) si cada mensaje se envió, se entregó, se leyó o falló y por qué.
 */

export type EstadoEntrega = "pending" | "sent" | "delivered" | "read" | "failed";

export interface EventoEntrega {
  waMessageId: string;
  estado: "sent" | "delivered" | "read" | "failed";
  fecha: string;
  error: string | null;
  detalle: string | null;
}

/** Fallo al enviar con el código de Meta. El mensaje de error nunca lleva el texto ni el número. */
export class ErrorEnvioWhatsApp extends Error {
  constructor(mensaje: string, readonly codigo: string, readonly detalle: string | null = null) {
    super(`${mensaje}:${codigo}`);
    this.name = "ErrorEnvioWhatsApp";
  }
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? v as Record<string, unknown> : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const codigoMeta = (v: unknown): string | null => (/^\d{1,9}$/.test(String(v ?? "")) ? String(v) : null);

/** Los títulos de Meta son genéricos («Message undeliverable»); por si acaso se tachan los números largos. */
const limpiarDetalle = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.replace(/\d{7,}/g, "•••").replace(/\s+/g, " ").trim().slice(0, 200) : null;

/** Id del mensaje en la respuesta de Meta al enviarlo. */
export function idDeEnvio(respuesta: unknown): string | null {
  const id = obj(lista(obj(respuesta).messages)[0]).id;
  return typeof id === "string" && id.length > 0 && id.length <= 256 ? id : null;
}

/** Error de Meta al rechazar un envío: código propio si lo trae; si no, el estado HTTP. */
export function errorDeRespuesta(mensaje: string, status: number, cuerpo: unknown): ErrorEnvioWhatsApp {
  const e = obj(obj(cuerpo).error);
  // No se guarda `message`: puede repetir datos del envío.
  return new ErrorEnvioWhatsApp(mensaje, codigoMeta(e.code) ?? `http_${status}`);
}

export function codigoDeError(err: unknown): { error: string; detalle: string | null } {
  if (err instanceof ErrorEnvioWhatsApp) return { error: err.codigo, detalle: err.detalle };
  if (err instanceof Error && err.message === "whatsapp_not_configured") return { error: "sin_configurar", detalle: null };
  return { error: "red", detalle: null };
}

/** Saca los avisos de entrega del webhook. Ignora lo que no reconoce y los de llamadas. */
export function extraerEntregas(payload: unknown): EventoEntrega[] {
  const out: EventoEntrega[] = [];
  for (const e of lista(obj(payload).entry)) {
    for (const ch of lista(obj(e).changes)) {
      const c = obj(ch);
      if (c.field !== undefined && c.field !== "messages") continue;
      for (const s of lista(obj(c.value).statuses)) {
        const so = obj(s);
        const { id, status } = so;
        if (typeof id !== "string" || !id || id.length > 256) continue;
        if (status !== "sent" && status !== "delivered" && status !== "read" && status !== "failed") continue;
        const seg = Number(so.timestamp);
        const fecha = new Date(Number.isFinite(seg) && seg > 1e9 && seg < 1e11 ? seg * 1000 : Date.now()).toISOString();
        const err = obj(lista(so.errors)[0]);
        out.push({
          waMessageId: id, estado: status, fecha,
          error: status === "failed" ? codigoMeta(err.code) ?? "desconocido" : null,
          detalle: status === "failed" ? limpiarDetalle(err.title) : null,
        });
      }
    }
  }
  return out;
}

/** Desde qué estados se puede pasar a este. Los avisos llegan desordenados y repetidos: nunca se retrocede. */
export const DESDE: Record<EventoEntrega["estado"], EstadoEntrega[]> = {
  sent: ["pending"],
  delivered: ["pending", "sent"],
  read: ["pending", "sent", "delivered"],
  failed: ["pending", "sent"],
};

const MOTIVOS: Record<string, string> = {
  "131047": "Pasaron más de 24 h desde su último mensaje. Meta solo deja escribirle con una plantilla.",
  "131026": "Ese número no puede recibirlo: no tiene WhatsApp, no ha aceptado los términos o usa una versión vieja.",
  "131049": "Meta decidió no entregarlo para no saturar a la persona. Espera antes de volver a intentarlo.",
  "131050": "La persona pidió no recibir mensajes de marketing.",
  "130472": "Meta tiene ese número en un experimento y no entrega mensajes de marketing.",
  "131048": "Meta limitó tus envíos porque varias personas los bloquearon o reportaron.",
  "131056": "Demasiados mensajes seguidos a la misma persona. Espera unos minutos.",
  "130429": "Se enviaron demasiados mensajes por segundo. Intenta de nuevo.",
  "80007": "La cuenta llegó a su límite de envíos. Intenta más tarde.",
  "131042": "Hay un problema con el método de pago de WhatsApp en Meta.",
  "131031": "Meta bloqueó la cuenta de WhatsApp. Revisa el Administrador de WhatsApp.",
  "368": "Meta bloqueó temporalmente la cuenta por incumplir sus políticas.",
  "130497": "La cuenta no puede escribir a números de ese país.",
  "131021": "El número de destino es el mismo que envía.",
  "131030": "Ese número no está en la lista de prueba de la app de Meta.",
  "131045": "El número de WhatsApp no está bien registrado en Meta.",
  "133010": "El número de WhatsApp no está registrado en Meta.",
  "131051": "Ese tipo de mensaje no se puede enviar.",
  "131053": "Meta no pudo procesar el archivo.",
  "131000": "Falló WhatsApp por un error de Meta. Intenta de nuevo.",
  "131016": "WhatsApp no estaba disponible. Intenta de nuevo.",
  "131057": "La cuenta de WhatsApp está en mantenimiento. Intenta más tarde.",
  "132000": "La plantilla no coincide con el número de datos enviados.",
  "132001": "La plantilla no existe o Meta aún no la aprueba en ese idioma.",
  "132005": "El texto de la plantilla quedó demasiado largo.",
  "132007": "Meta rechazó el contenido de la plantilla.",
  "132012": "Un dato de la plantilla tiene un formato incorrecto.",
  "132015": "Meta pausó la plantilla por baja calidad.",
  "132016": "Meta desactivó la plantilla por baja calidad.",
  "190": "El token de WhatsApp venció o ya no es válido.",
  "10": "El token de WhatsApp no tiene permiso para enviar.",
  "100": "Meta no aceptó los datos del mensaje.",
  sin_configurar: "WhatsApp no está configurado en el servidor.",
  red: "No hubo respuesta de Meta. Puede que sí haya salido: revisa antes de repetirlo.",
};

/** Explicación en español del fallo, con el código para buscarlo. */
export function motivoFallo(error: string | null | undefined, detalle?: string | null): string {
  if (!error) return "No hay más detalle.";
  const codigo = /^\d+$/.test(error) ? ` (código ${error})` : "";
  const motivo = MOTIVOS[error] ?? (detalle ? `Meta dice: «${detalle}».` : error.startsWith("http_") ? `Meta respondió con el error ${error.slice(5)}.` : "Meta no dio el motivo.");
  return `${motivo}${codigo}`;
}

export interface VistaEntrega { palomitas: "" | "✓" | "✓✓"; texto: string; tono: "gris" | "azul" | "rojo" }

/** Cómo se ve la entrega en el chat. Null en mensajes entrantes. */
export function vistaEntrega(m: { direccion: string; delivery_status?: string | null }): VistaEntrega | null {
  if (m.direccion !== "saliente") return null;
  switch (m.delivery_status) {
    case "read": return { palomitas: "✓✓", texto: "Leído", tono: "azul" };
    case "delivered": return { palomitas: "✓✓", texto: "Entregado", tono: "gris" };
    case "sent": return { palomitas: "✓", texto: "Enviado", tono: "gris" };
    case "failed": return { palomitas: "", texto: "No se entregó", tono: "rojo" };
    case "pending": return { palomitas: "", texto: "Enviando…", tono: "gris" };
    default: return null;
  }
}
