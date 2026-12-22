/**
 * Llamadas telefónicas con Twilio, fase 1 (puente). Puro: sin red ni base.
 * Twilio llama primero a TU celular; al contestar oyes un aviso y se marca al lead con el número de Twilio.
 */

export type EstadoTel = "iniciando" | "llamando_a_ti" | "conectando" | "en_curso" | "terminada" | "no_contesto" | "ocupado" | "fallida" | "cancelada";
export const ESTADOS_ABIERTOS: EstadoTel[] = ["iniciando", "llamando_a_ti", "conectando", "en_curso"];

/** Número de México a E.164: 10 dígitos, 52+10 o 521+10 (formato viejo de celular) → +52XXXXXXXXXX. Otros países con + y 10–15 dígitos. */
export function aE164(v: string | null | undefined): string | null {
  if (!v) return null;
  const limpio = v.trim();
  const d = limpio.replace(/\D/g, "");
  if (/^\d{10}$/.test(d)) return `+52${d}`;
  if (/^52\d{10}$/.test(d)) return `+${d}`;
  if (/^521\d{10}$/.test(d)) return `+52${d.slice(3)}`;
  if (limpio.startsWith("+") && /^\d{10,15}$/.test(d)) return `+${d}`;
  return null;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** TwiML de la pierna del admin: aviso y marcar al lead. `estadoUrl` recibe el final de la pierna del lead. */
export function twimlPuente(destino: string, callerId: string, estadoUrl: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">Conectando con tu contacto.</Say>`
    + `<Dial callerId="${xml(callerId)}" timeout="30" timeLimit="3600" answerOnBridge="true">`
    + `<Number statusCallback="${xml(estadoUrl)}" statusCallbackEvent="answered completed" statusCallbackMethod="POST">${xml(destino)}</Number>`
    + `</Dial></Response>`;
}

/**
 * Estado nuevo a partir del callback. `pierna`: "admin" (la llamada a tu celular) o "lead" (la que marca al contacto).
 * Nunca regresa una llamada cerrada a abierta.
 */
export function siguienteEstado(actual: EstadoTel, pierna: "admin" | "lead", callStatus: string, dialStatus?: string): EstadoTel {
  if (!ESTADOS_ABIERTOS.includes(actual)) return actual;
  const s = callStatus.toLowerCase();
  if (pierna === "admin") {
    if (s === "queued" || s === "initiated" || s === "ringing") return "llamando_a_ti";
    if (s === "in-progress") return actual === "en_curso" ? "en_curso" : "conectando";
    if (s === "completed") {
      if (actual === "en_curso") return "terminada";
      const d = (dialStatus ?? "").toLowerCase();
      return d === "busy" ? "ocupado" : d === "failed" ? "fallida" : actual === "conectando" ? "no_contesto" : "cancelada";
    }
    if (s === "busy" || s === "no-answer" || s === "canceled") return "cancelada"; // no contestaste tú
    if (s === "failed") return "fallida";
    return actual;
  }
  if (s === "in-progress" || s === "answered") return "en_curso";
  if (s === "completed") return "terminada";
  if (s === "busy") return "ocupado";
  if (s === "no-answer" || s === "canceled") return "no_contesto";
  if (s === "failed") return "fallida";
  return actual;
}

export const ETIQUETA_ESTADO: Record<EstadoTel, string> = {
  iniciando: "Iniciando…", llamando_a_ti: "Sonando tu celular…", conectando: "Marcando al contacto…", en_curso: "En llamada",
  terminada: "Terminada", no_contesto: "No contestó", ocupado: "Ocupado", fallida: "No se pudo llamar", cancelada: "Cancelada",
};
