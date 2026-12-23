/**
 * Un número, un solo papel por mensaje. Lógica pura: el webhook la usa para decidir quién contesta y a quién se avisa.
 *
 * - equipo: número de administrador (WHATSAPP_MASTER_ADMIN_NUMBERS). Nunca es prospecto, nunca genera avisos ni
 *   recordatorios, y «lo atiende una persona» no aplica: la persona es él.
 * - asistente: miembro de un espacio de Nasus Assistant.
 * - ventas: cualquier otro.
 */
import { esEntrar, esReactivar, esTablero, parseComandoClave } from "@/lib/asistente/core";

export type EstadoEspacio = "prueba" | "activo" | "vencido";

const PREFIJO_CONSOLA = /^(admin|consola)\b[\s:,.-]*/i;

/** Texto sin el prefijo «admin …», o null si no lo trae. */
export function sinPrefijoConsola(texto: string): string | null {
  const t = texto.trim();
  return PREFIJO_CONSOLA.test(t) ? t.replace(PREFIJO_CONSOLA, "").trim() : null;
}

/** ¿El mensaje de un admin va a la consola (true) o a su propio Nasus Assistant (false)? */
export function adminVaAConsola(p: { texto: string; espacio: EstadoEspacio | null; confirmacionPendiente: boolean }): boolean {
  if (sinPrefijoConsola(p.texto) !== null || p.confirmacionPendiente) return true;
  if (/\bdemo\b/i.test(p.texto)) return false; // quiere empezar una prueba él mismo
  if (p.espacio === "prueba" || p.espacio === "activo") return false;
  // Prueba vencida: solo lo que es claramente del asistente (volver a entrar o reactivarla).
  if (p.espacio === "vencido") return !(esReactivar(p.texto) || esTablero(p.texto) || esEntrar(p.texto) || parseComandoClave(p.texto));
  return true;
}

export const esSaludo = (t: string): boolean =>
  /^(hola+|holi|buenas|buen dia|buenos dias|buenas tardes|buenas noches|que tal|hey|hi|hello|menu|ayuda)$/.test(
    t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\s]/g, "").replace(/\s+/g, " ").trim());

/** Título del único aviso al empezar una conversación. Un cliente que ya paga usa su asistente en privado: no se avisa. */
export function tituloInicio(quien: "ventas" | "asistente" | "noticiero", espacio: EstadoEspacio | null): string | null {
  if (quien === "ventas") return "Nueva conversación";
  if (quien === "noticiero") return "Nueva conversación · llegó por el anuncio de una nota";
  if (espacio === "activo") return null;
  if (espacio === "vencido") return "Nueva conversación · su prueba del Assistant terminó";
  if (espacio === "prueba") return "Nueva conversación · en prueba del Assistant";
  return "Nueva conversación · registrándose en el Assistant";
}

/** Quita lo que no debe quedar en el historial ni en avisos: la contraseña del tablero y el enlace de un solo uso. */
export function ocultarSecretos(texto: string, clave?: string | null): string {
  let t = texto.replace(/(\/asistente\/[^\s/?]+\/entrar\?c=)[a-f0-9]+/gi, "$1••••");
  if (clave) t = t.split(clave).join("••••");
  return t;
}
/** La clave que trae «CONTRASEÑA clave» (también una inválida: la persona pudo escribir la que usa en otro lado). */
export function claveEnTexto(texto: string): string | null {
  const c = parseComandoClave(texto);
  if (c?.accion === "poner") return c.clave;
  if (c?.accion !== "invalida") return null;
  return /^(?:contrase[ñn]a|password)(?: del tablero)?[\s:=]+([\s\S]+)$/i.exec(texto.trim().normalize("NFC"))?.[1].trim() || null;
}

/** Quién escribió cada mensaje del chat, para la etiqueta del inbox. */
export function autorMensaje(m: { direccion: string; sender_type?: string | null; admin_actor?: string | null }): string {
  if (m.direccion === "entrante") return m.admin_actor === "master_admin" ? "Tú (admin)" : "Contacto";
  switch (m.admin_actor) {
    case "asistente": return "Nasus Assistant";
    case "automatizacion": return "Automatización";
    case "aviso": return "Aviso al admin";
    case "consola": return "Consola admin";
    case "ventas": return "IA de ventas";
    case "cotizador": return "Cotización";
    case "noticiero": return "Noticiero";
  }
  return m.sender_type === "human" ? `Humano${m.admin_actor ? ` · ${m.admin_actor}` : ""}` : "IA";
}
