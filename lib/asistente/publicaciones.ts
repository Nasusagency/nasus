/**
 * Publicaciones en redes (puro, docs/asistente-redes-sociales.md fase 1B). Sin red ni base.
 * Por ahora publica en Facebook e Instagram (Meta); las demás redes se suman con su propio publicador.
 */
import type { Plan } from "./core";
import type { RedId } from "./redes";

export type TipoMedio = "imagen" | "video";
export type EstadoPublicacion = "borrador" | "programada" | "publicando" | "publicada" | "parcial" | "error" | "cancelada";
export type EstadoDestino = "pendiente" | "procesando" | "publicada" | "error";

/** Un destino = una cuenta conectada. `contenedor` es el contenedor de Instagram mientras procesa el video. */
export interface Destino { cuenta: string; red: RedId; cuenta_id: string; nombre: string | null; estado: EstadoDestino; ref?: string | null; contenedor?: string | null; url?: string | null; error?: string | null; desde?: string | null; intento?: string | null }

/** Redes que ya tienen publicador. */
export const REDES_PUBLICABLES: RedId[] = ["facebook", "instagram", "threads"];
/** Límite de texto por red (Threads corta en 500). */
export const LIMITE_TEXTO: Partial<Record<RedId, number>> = { instagram: 2200, threads: 500 };
/** ¿El texto cabe en todas las redes elegidas? Devuelve la primera que no. */
export function redSinEspacio(texto: string, redes: RedId[]): RedId | null {
  return redes.find((r) => texto.length > (LIMITE_TEXTO[r] ?? Infinity)) ?? null;
}

/** Publicaciones programadas por mes según el plan. */
export const PUBLICACIONES_MES: Record<Plan, number> = { basica: 0, pro: 20, promax: 60 };
/** Borradores abiertos a la vez (cada uno ocupa un archivo). */
export const BORRADORES_MAX = 10;
export const SUGERENCIAS_DIA = 30;
/** Archivos que se pueden subir al día por negocio (cuenta también los cancelados). */
export const SUBIDAS_DIA = 20;
export const DIAS_MAX_PROGRAMAR = 60;
/** Instagram tarda en procesar los videos; si pasa esto, se da por fallido. */
export const MINUTOS_MAX_PROCESO = 45;

export const MIME: Record<string, { tipo: TipoMedio; ext: string; max: number }> = {
  "image/jpeg": { tipo: "imagen", ext: "jpg", max: 8 * 1024 * 1024 },
  "image/png": { tipo: "imagen", ext: "png", max: 8 * 1024 * 1024 },
  "image/webp": { tipo: "imagen", ext: "webp", max: 8 * 1024 * 1024 },
  "video/mp4": { tipo: "video", ext: "mp4", max: 50 * 1024 * 1024 },
  "video/quicktime": { tipo: "video", ext: "mov", max: 50 * 1024 * 1024 },
};

/** Valida el archivo que se va a subir. */
export function validarArchivo(mime: unknown, tamano: unknown): { tipo: TipoMedio; ext: string } | "tipo" | "tamano" {
  const m = typeof mime === "string" ? MIME[mime.toLowerCase()] : undefined;
  if (!m) return "tipo";
  if (typeof tamano !== "number" || !Number.isFinite(tamano) || tamano <= 0 || tamano > m.max) return "tamano";
  return { tipo: m.tipo, ext: m.ext };
}

/** Texto de la publicación: sin caracteres de control, hasta 2,200 (límite de Instagram) y máx. 30 hashtags. */
export function limpiarTexto(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/\r\n?/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
  if (t.length > 2200) return null;
  if ((t.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []).length > 30) return null;
  return t;
}

/** Fecha de publicación: «ahora» o una fecha futura dentro de 60 días. Devuelve ISO o null. */
export function validarCuando(v: unknown, ahora = Date.now()): string | null {
  if (v === "ahora") return new Date(ahora).toISOString();
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  if (!Number.isFinite(t) || t < ahora - 60_000 || t > ahora + DIAS_MAX_PROGRAMAR * 86_400_000) return null;
  return new Date(Math.max(t, ahora)).toISOString();
}

/** Horario sugerido: el siguiente 1 p.m. o 7 p.m. de México con al menos 30 min de margen. */
export function horarioSugerido(ahora = Date.now()): string {
  const MX = 6 * 3600_000; // UTC−6 (México no usa horario de verano desde 2022)
  const local = new Date(ahora - MX);
  for (let d = 0; d < 3; d++) {
    for (const h of [13, 19]) {
      const t = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + d, h) + MX;
      if (t >= ahora + 30 * 60_000) return new Date(t).toISOString();
    }
  }
  return new Date(ahora + 86_400_000).toISOString();
}

/** Estado de la publicación según sus destinos. */
export function estadoFinal(destinos: Destino[]): EstadoPublicacion | null {
  if (destinos.some((d) => d.estado === "pendiente" || d.estado === "procesando")) return null;
  const ok = destinos.filter((d) => d.estado === "publicada").length;
  return ok === destinos.length ? "publicada" : ok > 0 ? "parcial" : "error";
}

/** Recorte para Instagram: proporción entre 4:5 y 1.91:1. Devuelve el área a conservar (centrada) o null si ya cabe. */
export function recorteInstagram(ancho: number, alto: number): { left: number; top: number; width: number; height: number } | null {
  const r = ancho / alto;
  if (r >= 0.8 && r <= 1.91) return null;
  if (r < 0.8) { const h = Math.round(ancho / 0.8); return { left: 0, top: Math.floor((alto - h) / 2), width: ancho, height: h }; }
  const w = Math.round(alto * 1.91);
  return { left: Math.floor((ancho - w) / 2), top: 0, width: w, height: alto };
}

/** Código de error corto para guardar (nunca el mensaje de la red, que puede traer datos). */
export const codigoError = (v: unknown) => typeof v === "string" ? v.replace(/[^a-z0-9_:-]/gi, "").slice(0, 60) || "fallo" : "fallo";

export const NOMBRE_ESTADO: Record<EstadoPublicacion, string> = {
  borrador: "Borrador", programada: "Programada", publicando: "Publicando…", publicada: "Publicada", parcial: "Publicada en parte", error: "No se pudo", cancelada: "Cancelada",
};

/** Mensajes de error para el dueño. */
export function textoError(codigo: string | null | undefined): string {
  const c = codigo ?? "";
  if (c === "sin_token") return "La cuenta ya no está conectada. Vuelve a conectarla en «Tus cuentas».";
  if (c === "ig_tiempo") return "Instagram tardó demasiado en procesar el video.";
  if (c === "ig_proceso") return "Instagram no aceptó el video (revisa que dure de 3 a 90 s y sea vertical u horizontal estándar).";
  if (c === "archivo") return "No encontramos el archivo. Súbelo de nuevo.";
  if (c === "threads_tiempo") return "Threads tardó demasiado en procesar el archivo.";
  if (c === "threads_proceso") return "Threads no aceptó el archivo (videos MP4 o MOV de hasta 5 min).";
  if (/^threads_(190|102)$/.test(c)) return "El permiso de Threads venció. Vuelve a conectarlo en «Tus cuentas».";
  if (/^threads_(10|200)$/.test(c)) return "Threads no dio permiso para publicar. Vuelve a conectarlo y acepta los permisos.";
  if (c === "incierto") return "Se cortó la conexión mientras publicábamos: revisa en la red si salió antes de intentarlo otra vez.";
  if (/^meta_(190|102|463|467)$/.test(c)) return "El permiso de la cuenta venció. Vuelve a conectarla en «Tus cuentas».";
  if (/^meta_(10|200|3|294)$/.test(c)) return "La cuenta no dio permiso para publicar. Vuelve a conectarla y acepta los permisos.";
  if (c === "meta_9" || c === "meta_4" || c === "meta_32" || c === "meta_368") return "La red pidió esperar (límite de publicaciones). Intenta más tarde.";
  return "La red rechazó la publicación. Intenta de nuevo o escríbenos.";
}

// ── Por WhatsApp ─────────────────────────────────────────────────────────────

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** ¿El pie de la foto pide publicarla? (los videos siempre se ofrecen: no son notas ni tickets) */
export function pidePublicar(pie: string | null | undefined): boolean {
  if (!pie) return false;
  return /\b(publica(la|lo|r|mela|melo)?|publiques|postea(la|lo|r)?|subela|subelo|sube(la|lo)? a (mis )?(redes|face|facebook|insta|instagram|threads)|para (mis )?(redes|face|facebook|insta|instagram|ig|fb|threads)|en (mis )?(redes|face|facebook|insta|instagram|threads))\b/.test(sinAcentos(pie));
}

/** Lo que queda del pie como idea para el texto, sin la orden de publicar. */
export function ideaDelPie(pie: string | null | undefined): string {
  if (!pie) return "";
  return pie
    .replace(/(^|\s)(s[uú]be(la|lo)?\s+a|para|en|a)\s+(mis\s+)?(redes|face|facebook|insta|instagram|ig|fb|threads)(?=$|[\s,.;:!])/gi, " ")
    .replace(/(^|\s)(publ[ií]ca(la|lo|mela|melo)?|publicar|post[eé]a(la|lo)?|postear|s[uú]bela|s[uú]belo)(?=$|[\s,.;:!])/gi, " ")
    .replace(/\s+/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim().slice(0, 300);
}

export type RespuestaPublicacion = { accion: "si" | "ahora" | "no" } | { accion: "texto"; texto: string };

/**
 * Respuesta a una propuesta de publicación por WhatsApp. Palabras explícitas (no «sí», «ok» ni «ya»: esos
 * pueden responder otra pregunta del asistente y una publicación es pública).
 */
export function respuestaPublicacion(t: string): RespuestaPublicacion | null {
  const crudo = t.trim();
  const m = /^texto\s*:\s*([\s\S]+)$/i.exec(crudo);
  if (m) return { accion: "texto", texto: m[1].trim() };
  const s = sinAcentos(crudo).replace(/[¡!¿?.,]/g, "").replace(/\s+/g, " ").trim();
  if (/^(si )?(publicar|publicala|publicalo) (ya|ahora|ahora mismo)$/.test(s)) return { accion: "ahora" };
  if (/^(si )?(publicar|publicala|publicalo|programar|programala|programalo)$/.test(s)) return { accion: "si" };
  if (/^(descartar|descartala|descartalo|no publicar|no la publiques|no lo publiques)$/.test(s)) return { accion: "no" };
  return null;
}

/** Hora legible en México («hoy 7:00 p.m.», «mañana 1:00 p.m.», «sáb 20 dic 7:00 p.m.»). */
export function horaLegible(iso: string, ahora = Date.now()): string {
  const f = (d: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", ...o }).format(d);
  const t = Date.parse(iso);
  const dia = (d: number) => f(d, { year: "numeric", month: "2-digit", day: "2-digit" });
  const hora = f(t, { hour: "numeric", minute: "2-digit", hour12: true }).replace(/\s?a\.?\s?m\.?/i, " a.m.").replace(/\s?p\.?\s?m\.?/i, " p.m.");
  if (dia(t) === dia(ahora)) return `hoy ${hora}`;
  if (dia(t) === dia(ahora + 86400_000)) return `mañana ${hora}`;
  return `${f(t, { weekday: "short", day: "numeric", month: "short" })} ${hora}`;
}

/** Mensaje con la propuesta. */
export function textoPropuesta(texto: string, destinos: Pick<Destino, "red" | "nombre">[], cuando: string, ahora = Date.now()): string {
  const red = (r: RedId) => (r === "facebook" ? "Facebook" : r === "instagram" ? "Instagram" : r === "threads" ? "Threads" : r);
  const donde = destinos.map((d) => `${red(d.red)}${d.nombre ? ` (${d.nombre})` : ""}`).join(", ");
  return `📣 Te propongo esta publicación:\n\n${texto || "(sin texto)"}\n\nEn: ${donde}\nCuándo: ${horaLegible(cuando, ahora)}\n\nResponde PUBLICAR para programarla, PUBLICAR YA para que salga ahora o DESCARTAR. Para cambiar el texto escribe «TEXTO: tu texto». Otra hora u otras cuentas: tablero → Publicaciones.`;
}
