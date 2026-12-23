/**
 * Llamadas por WhatsApp (Calling API de Meta): partes puras, sin red ni base.
 * El servidor solo hace la señalización (SDP); el audio va del navegador del admin a Meta.
 */

export type DireccionLlamada = "saliente" | "entrante";
export type EstadoLlamada = "marcando" | "timbrando" | "conectada" | "terminada" | "rechazada" | "perdida" | "fallida";

export interface Llamada {
  id: string;
  call_id: string | null;
  contact_id: string | null;
  numero: string;
  direccion: DireccionLlamada;
  estado: EstadoLlamada;
  sdp_oferta: string | null;
  sdp_respuesta: string | null;
  transcribir: boolean;
  error: string | null;
  conectada_at: string | null;
  terminada_at: string | null;
  duracion_seg: number | null;
  interaccion_id: string | null;
  created_at: string;
}

export const ESTADOS_ABIERTOS: EstadoLlamada[] = ["marcando", "timbrando", "conectada"];

/** Una entrante sin contestar se deja de mostrar después de esto. */
export const TIMBRE_MAX_MS = 90_000;

/**
 * Propósito que Meta lee en voz alta antes de transcribir (máx. 250, en el idioma del aviso):
 * «El audio de esta llamada se transcribirá con el siguiente propósito: …».
 */
export const PROPOSITO_TRANSCRIPCION = "dar seguimiento a tu solicitud con Nasus Agency";

export function cuerpoTranscripcion(transcribir: boolean, proposito = PROPOSITO_TRANSCRIPCION) {
  return transcribir
    ? { status: "ENABLED", purpose: proposito.slice(0, 250), announcement_language: "es" }
    : { status: "DISABLED" };
}

export function sdpValido(sdp: unknown): sdp is string {
  return typeof sdp === "string" && sdp.startsWith("v=0") && sdp.length <= 20_000;
}

export type EventoLlamada =
  | { tipo: "connect"; callId: string; numero: string; direccion: DireccionLlamada; sdpTipo: "offer" | "answer" | null; sdp: string | null }
  | { tipo: "status"; callId: string; status: "RINGING" | "ACCEPTED" | "REJECTED" }
  | { tipo: "terminate"; callId: string; completada: boolean; duracion: number | null; inicio: number | null }
  | { tipo: "transcripcion"; callId: string; numero: string | null; documentoId: string | null; url: string | null };

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? v as Obj : {});
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const soloDigitos = (v: unknown): string | null => {
  const s = str(v)?.replace(/\D/g, "");
  return s && /^\d{8,15}$/.test(s) ? s : null;
};

/** Saca los eventos de llamada del webhook (`field = calls`). Ignora lo que no reconoce. */
export function extraerEventosLlamada(payload: unknown): EventoLlamada[] {
  const out: EventoLlamada[] = [];
  const entradas = Array.isArray(obj(payload).entry) ? obj(payload).entry as unknown[] : [];
  for (const e of entradas) {
    const cambios = Array.isArray(obj(e).changes) ? obj(e).changes as unknown[] : [];
    for (const ch of cambios) {
      const c = obj(ch);
      if (c.field !== "calls") continue;
      const v = obj(c.value);
      for (const s of Array.isArray(v.statuses) ? v.statuses as unknown[] : []) {
        const so = obj(s);
        const callId = str(so.id);
        const st = str(so.status)?.toUpperCase();
        if (so.type === "call" && callId && (st === "RINGING" || st === "ACCEPTED" || st === "REJECTED")) out.push({ tipo: "status", callId, status: st });
      }
      for (const l of Array.isArray(v.calls) ? v.calls as unknown[] : []) {
        const lo = obj(l);
        const callId = str(lo.id);
        if (!callId) continue;
        const entrante = lo.direction === "USER_INITIATED";
        if (lo.event === "connect") {
          const ses = obj(lo.session);
          const tipo = ses.sdp_type === "offer" || ses.sdp_type === "answer" ? ses.sdp_type : null;
          const numero = soloDigitos(entrante ? lo.from : lo.to);
          if (numero) out.push({ tipo: "connect", callId, numero, direccion: entrante ? "entrante" : "saliente", sdpTipo: tipo, sdp: sdpValido(ses.sdp) ? ses.sdp : null });
        } else if (lo.event === "terminate") {
          const st = str(lo.status)?.toUpperCase();
          out.push({ tipo: "terminate", callId, completada: st !== "FAILED", duracion: num(lo.duration), inicio: num(lo.start_time) });
        } else if (lo.event === "call_transcription_available") {
          const doc = obj(obj(lo.call_transcript).document);
          out.push({ tipo: "transcripcion", callId, numero: soloDigitos(lo.from) ?? soloDigitos(lo.to), documentoId: str(doc.id), url: str(doc.url) });
        }
      }
    }
  }
  return out;
}

/** Estado al que lleva un aviso de Meta, sin retroceder una llamada ya cerrada. */
export function siguienteEstado(actual: EstadoLlamada, ev: EventoLlamada): EstadoLlamada {
  if (!ESTADOS_ABIERTOS.includes(actual)) return actual;
  if (ev.tipo === "status") return ev.status === "RINGING" ? (actual === "conectada" ? actual : "timbrando") : ev.status === "ACCEPTED" ? "conectada" : "rechazada";
  if (ev.tipo === "terminate") {
    if (!ev.completada) return "fallida";
    return actual === "conectada" || (ev.duracion ?? 0) > 0 ? "terminada" : "perdida";
  }
  return actual;
}

/**
 * Documento de transcripción de Meta → «Nasus: …\nCliente: …». Canal 0 = negocio,
 * canal 1 = contacto. Si no hay segmentos, usa `transcript.text` con sus etiquetas.
 */
export function textoTranscripcion(doc: unknown, negocio = "Nasus"): string {
  const t = obj(obj(doc).transcript);
  const segs = Array.isArray(t.segments) ? t.segments as unknown[] : [];
  const lineas: string[] = [];
  for (const s of segs) {
    const so = obj(s);
    const texto = str(so.text)?.trim();
    if (!texto) continue;
    const quien = so.channel === 0 || so.speaker === "Business" ? negocio : "Cliente";
    const ultima = lineas[lineas.length - 1];
    if (ultima?.startsWith(`${quien}: `)) lineas[lineas.length - 1] = `${ultima} ${texto}`;
    else lineas.push(`${quien}: ${texto}`);
  }
  if (lineas.length) return lineas.join("\n");
  return (str(t.text) ?? "").replace(/\[Business\]\s*/g, `\n${negocio}: `).replace(/\[Customer\]\s*/g, "\nCliente: ").trim();
}

/** Error de Meta → mensaje para la persona. 138006 = el contacto no ha dado permiso de llamada. */
export function mensajeErrorMeta(code: number | null): string {
  if (code === 138006) return "Este contacto no te ha dado permiso de llamada. Pídeselo por WhatsApp (botón «Pedir permiso»).";
  if (code === 138037 || code === 138012 || code === 138005) return "Llegaste al límite de llamadas de Meta. Intenta más tarde.";
  if (code === 138000) return "Las llamadas no están activadas en el número 1602 (WhatsApp Manager → Teléfonos → Llamadas).";
  if (code === 138001) return "Ese número no puede recibir llamadas de WhatsApp.";
  if (code === 138003) return "Ya hay una llamada en curso con este contacto.";
  if (code === 138013 || code === 138014) return "Meta tiene desactivadas las llamadas salientes del 1602 por ahora.";
  return "Meta no aceptó la llamada. Revisa que las llamadas estén activadas en el 1602.";
}

export function enmascarar(numero: string): string {
  return `••${numero.slice(-4)}`;
}
