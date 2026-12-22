/**
 * Llamadas por teléfono del negocio con su cuenta de Twilio. Puro: sin red ni base.
 */
import { aE164, type EstadoTel } from "@/lib/telefono/twilio-core";

export interface CredTwilio { sid: string; token: string }

export const limpiarSid = (v: unknown): string | null => (typeof v === "string" && /^AC[0-9a-f]{32}$/.test(v.trim()) ? v.trim() : null);
export const limpiarToken = (v: unknown): string | null => (typeof v === "string" && /^[0-9a-f]{32}$/.test(v.trim()) ? v.trim() : null);

/**
 * A quién se puede llamar: México, Estados Unidos y Canadá, sin números de tarifa especial. El resto se bloquea a propósito:
 * las llamadas a destinos caros son el fraude más común con cuentas de telefonía robadas.
 */
export function destinoPermitido(v: unknown): string | null {
  if (typeof v !== "string" || /^\s*(?:\+(?!52|1)|00)/.test(v)) return null; // otro país, aunque tenga 10 dígitos
  const n = aE164(v);
  if (!n) return null;
  if (/^\+52\d{10}$/.test(n)) return /^\+52(?:900|800)/.test(n) ? null : n;
  return /^\+1[2-9]\d{2}[2-9]\d{6}$/.test(n) && !/^\+1(?:900|976|809|829|849|876)/.test(n) ? n : null;
}

export interface NumeroTwilio { sid: string; numero: string; voz: boolean; voiceUrl: string | null }
/** Números de la cuenta (`IncomingPhoneNumbers.json`). Tolera campos que falten. */
export function leerNumeros(json: unknown): NumeroTwilio[] {
  const l = (json as { incoming_phone_numbers?: unknown } | null)?.incoming_phone_numbers;
  if (!Array.isArray(l)) return [];
  return l.flatMap((x: Record<string, unknown>) => {
    const numero = typeof x?.phone_number === "string" ? x.phone_number : "", sid = typeof x?.sid === "string" ? x.sid : "";
    if (!/^\+\d{10,15}$/.test(numero) || !/^PN[0-9a-f]{32}$/.test(sid)) return [];
    return [{ sid, numero, voz: (x.capabilities as { voice?: unknown } | undefined)?.voice !== false, voiceUrl: typeof x.voice_url === "string" && x.voice_url ? x.voice_url : null }];
  });
}

/** Qué número usar: el que escribió, o el único con voz. Con varios se le pide elegir. */
export function elegirNumero(lista: NumeroTwilio[], pedido: string | null): { ok: true; numero: NumeroTwilio } | { ok: false; codigo: "sin_numero" | "elige_numero" | "numero_ajeno" } {
  const conVoz = lista.filter((n) => n.voz);
  if (pedido) { const n = conVoz.find((x) => x.numero === pedido); return n ? { ok: true, numero: n } : { ok: false, codigo: "numero_ajeno" }; }
  return conVoz.length === 1 ? { ok: true, numero: conVoz[0] } : { ok: false, codigo: conVoz.length ? "elige_numero" : "sin_numero" };
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Una entrante suena en el celular del dueño; al terminar, Twilio avisa a `fin`. */
export const twimlEntrante = (desvio: string, fin: string): string =>
  `<?xml version="1.0" encoding="UTF-8"?><Response><Dial timeout="25" timeLimit="3600" answerOnBridge="true" action="${xml(fin)}" method="POST"><Number>${xml(desvio)}</Number></Dial></Response>`;
export const TWIML_SIN_RESPUESTA = `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="es-MX">En este momento no podemos contestar. Te devolvemos la llamada en cuanto podamos.</Say><Hangup/></Response>`;
export const TWIML_COLGAR = `<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>`;

/** Cómo terminó una entrante, según `DialCallStatus`. */
export function estadoEntrante(dial: string | undefined): EstadoTel {
  const s = (dial ?? "").toLowerCase();
  return s === "completed" || s === "answered" ? "terminada" : s === "busy" ? "ocupado" : s === "failed" ? "fallida" : "no_contesto";
}

export const duracionTexto = (s: number | null): string => (s == null || s <= 0 ? "" : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ""}`.trim());

const MENSAJES: Record<string, string> = {
  datos_twilio: "Revisa los datos: el Account SID empieza con AC y el Auth Token son 32 letras y números.",
  twilio_credenciales: "Twilio no aceptó esos datos. Cópialos de la página de inicio de tu consola de Twilio.",
  sin_numero: "Esa cuenta no tiene un número con voz. Compra uno en Twilio → Phone Numbers y vuelve a intentar.",
  elige_numero: "Tienes varios números: elige con cuál quieres llamar.", numero_ajeno: "Ese número no está en tu cuenta de Twilio.",
  desvio_invalido: "Escribe tu celular a 10 dígitos.", desvio_igual: "El celular debe ser distinto al número de Twilio.",
  destino_invalido: "Solo se puede llamar a números de México, Estados Unidos y Canadá.", sin_cuenta: "Primero conecta tu cuenta de Twilio en «Tus cuentas».",
  en_curso: "Ya tienes una llamada en curso.", limite: "Llegaste al límite de 100 llamadas de hoy.", sin_celular: "No encontré tu celular: entra con tu enlace de WhatsApp en vez de la contraseña.",
  sin_permiso: "Solo el dueño puede conectarla.", red: "Twilio no respondió. Intenta de nuevo.", no_disponible: "Las llamadas por teléfono todavía no están disponibles.",
  twilio_21219: "Tu cuenta de Twilio es de prueba: solo llama a números verificados. Cárgale saldo para llamar a todos.", twilio_21215: "Twilio tiene bloqueado ese país en tu cuenta: actívalo en Voice → Geo Permissions.",
  twilio_21210: "Tu número de Twilio no se puede usar para llamar.",
};
export const mensajeTelefono = (c: string): string => MENSAJES[c] ?? (c.startsWith("twilio_") ? `Twilio no pudo llamar (código ${c.slice(7)}).` : "No se pudo. Intenta de nuevo.");
