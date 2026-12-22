/**
 * Conexiones del negocio (puro). Las de anuncios se piden desde el tablero y las aprueba la agencia:
 * un ID escrito por el cliente nunca se usa directo (podría ser de otra cuenta compartida con Nasus).
 */
import { limpiarCuentaGoogle, limpiarCuentaMeta } from "./anuncios";
import { esRedId, type ServicioRed } from "./redes";

export type ServicioAnuncios = "meta_ads" | "google_ads" | "tiktok_ads" | "chatgpt_ads";
/** «Hazlo por mí»: el negocio lo pide con un clic y el equipo de Nasus lo deja listo. */
export type ServicioNegocio = "whatsapp" | "correo" | "pagina_web" | "llamadas" | "facturacion" | "telefono";
/** `red_<red>`: «Avísame cuando esté» de una red que aún no se puede conectar sola. */
export type ServicioId = ServicioAnuncios | ServicioNegocio | ServicioRed;
export type EstadoSolicitud = "solicitada" | "rechazada" | "atendida";

export interface ServicioInfo { id: ServicioAnuncios; nombre: string; descripcion: string; dato: { etiqueta: string; ejemplo: string } | null; pasos: string[] }

export const SERVICIOS: ServicioInfo[] = [
  {
    id: "meta_ads", nombre: "Meta Ads (Facebook e Instagram)", descripcion: "Gasto, clics y resultados de tus campañas, cada día en tu tablero y con tu asistente.",
    dato: { etiqueta: "ID de tu cuenta publicitaria", ejemplo: "act_1234567890" },
    pasos: ["Entra a business.facebook.com → Configuración del negocio → Cuentas publicitarias.", "Copia el ID de tu cuenta (empieza con act_) y pégalo aquí.", "Te mandamos por WhatsApp el ID de socio de Nasus para que nos compartas la cuenta con permiso de solo ver reportes."],
  },
  {
    id: "google_ads", nombre: "Google Ads", descripcion: "Gasto, clics y conversiones de tus campañas de Google, cada día.",
    dato: { etiqueta: "ID de cliente de Google Ads", ejemplo: "123-456-7890" },
    pasos: ["Entra a ads.google.com: el ID está arriba a la derecha (10 dígitos).", "Pégalo aquí. Te llega una invitación de la cuenta de administrador de Nasus: acéptala en Google Ads → Administración → Acceso y seguridad → Administradores."],
  },
  {
    id: "tiktok_ads", nombre: "TikTok Ads", descripcion: "Tus campañas de TikTok junto con las demás.",
    dato: null,
    pasos: ["Pídelo y te escribimos para conectarla contigo. La lectura automática de TikTok está en desarrollo."],
  },
  {
    id: "chatgpt_ads", nombre: "Anuncios en ChatGPT", descripcion: "Si anuncias en ChatGPT, sus resultados junto con tus otras campañas.",
    dato: null,
    pasos: ["Pídelo y te escribimos para conectarlo contigo. La lectura automática está en desarrollo."],
  },
];

export const SERVICIOS_NEGOCIO: ServicioNegocio[] = ["whatsapp", "correo", "pagina_web", "llamadas", "facturacion", "telefono"];
export const esServicioNegocio = (v: unknown): v is ServicioNegocio => SERVICIOS_NEGOCIO.includes(v as ServicioNegocio);
export const esServicioRed = (v: unknown): v is ServicioRed => typeof v === "string" && v.startsWith("red_") && esRedId(v.slice(4));
export const esServicioId = (v: unknown): v is ServicioId => SERVICIOS.some((s) => s.id === v) || esServicioNegocio(v) || esServicioRed(v);

/** Nombre para avisos y el panel de la agencia. */
export const NOMBRE_SERVICIO: Record<ServicioId, string> = {
  meta_ads: "Meta Ads", google_ads: "Google Ads", tiktok_ads: "TikTok Ads", chatgpt_ads: "Anuncios en ChatGPT",
  whatsapp: "WhatsApp del negocio", correo: "Correo del negocio", pagina_web: "Página web", llamadas: "Llamadas", facturacion: "Facturación", telefono: "Llamadas por teléfono",
  red_facebook: "Facebook", red_instagram: "Instagram", red_threads: "Threads", red_youtube: "YouTube",
  red_tiktok: "TikTok", red_x: "X (Twitter)", red_linkedin: "LinkedIn", red_pinterest: "Pinterest",
};

/** Tipos de WhatsApp: solo la API de WhatsApp Business se puede conectar. */
export type TipoWhatsapp = "api" | "business" | "personal" | "nuevo";
export const esTipoWhatsapp = (v: unknown): v is TipoWhatsapp => v === "api" || v === "business" || v === "personal" || v === "nuevo";

/**
 * Lo que pide el negocio en «Hazlo por mí». `opcion` es el camino que eligió (p. ej. «crear» o «tengo»),
 * `dato` lo único que se le pregunta (un correo, su página). Devuelve null si no es válido.
 */
export function pedidoNegocio(servicio: ServicioNegocio, opcion: unknown, dato: unknown): { dato: string | null; nota: string } | null {
  switch (servicio) {
    case "whatsapp":
      if (opcion !== "api" && opcion !== "nuevo") return null;
      return { dato: opcion, nota: opcion === "api" ? "Ya tiene WhatsApp Business API: conectarlo." : "Quiere un número nuevo con la API (su WhatsApp actual no se puede conectar)." };
    case "correo": {
      if (opcion === "crear") return { dato: null, nota: "No tiene dominio: cotizarle dominio + correo (trabajo aparte)." };
      const c = limpiarCorreo(dato);
      return opcion === "tengo" && c ? { dato: c, nota: "Ya tiene correo: dejarlo como remitente y respuesta." } : null;
    }
    case "pagina_web": {
      if (opcion === "crear") return { dato: null, nota: "No tiene página: hacerle una (requerimiento extra). Incluir aviso de privacidad y casilla de permiso sin marcar (formulario conectado a su tablero)." };
      const u = limpiarPagina(dato);
      return opcion === "tengo" && u ? { dato: u, nota: "Ya tiene página: conectar su formulario y el botón de WhatsApp." } : null;
    }
    case "llamadas":
      return opcion === "activar" ? { dato: null, nota: "Quiere hacer y recibir llamadas desde su tablero." } : null;
    case "facturacion":
      if (opcion !== "crear" && opcion !== "tengo") return null;
      return { dato: opcion, nota: opcion === "crear" ? "No tiene cuenta de Facturama: abrírsela con su correo, dejarla conectada y pedirle que suba su sello y cambie la contraseña." : "Ya tiene cuenta de Facturama: conectarla con él o ella." };
    case "telefono":
      if (opcion !== "crear" && opcion !== "tengo") return null;
      return { dato: opcion, nota: opcion === "crear" ? "No tiene Twilio: abrirle la cuenta y conseguirle un número (Twilio cobra aparte)." : "Ya tiene cuenta de Twilio: conectarla con él o ella." };
  }
}

export function limpiarCorreo(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toLowerCase();
  return c.length <= 254 && /^[^\s@<>"']+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(c) ? c : null;
}

/** Correos gratuitos: no se puede enviar «desde» ellos (no son del negocio); solo sirven para recibir respuestas. */
const GRATUITOS = new Set(["gmail.com", "googlemail.com", "hotmail.com", "hotmail.es", "hotmail.com.mx", "outlook.com", "outlook.es", "live.com", "live.com.mx", "msn.com", "yahoo.com", "yahoo.com.mx", "yahoo.es", "icloud.com", "me.com", "aol.com", "prodigy.net.mx", "proton.me", "protonmail.com", "gmx.com", "zoho.com"]);

/**
 * Para enviar desde el correo del negocio: el correo limpio y su dominio. Devuelve el motivo si no se puede:
 * «gratuito» (Gmail, Hotmail…) o «reservado» (dominios de Nasus).
 */
export function correoConDominio(v: unknown): { correo: string; dominio: string } | "invalido" | "gratuito" | "reservado" {
  const correo = limpiarCorreo(v);
  if (!correo) return "invalido";
  const dominio = correo.split("@")[1];
  if (GRATUITOS.has(dominio)) return "gratuito";
  if (/(^|\.)nasus\.(mx|lat|online)$/.test(dominio) || dominio.length > 253) return "reservado";
  return { correo, dominio };
}

/** Página del negocio: solo dominio y ruta, con https. «mitienda.com» también sirve. */
export function limpiarPagina(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t || t.length > 200) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) || u.username || u.password) return null;
    return `https://${u.hostname.toLowerCase()}${u.pathname === "/" ? "" : u.pathname}`.slice(0, 200);
  } catch { return null; }
}

/** Limpia el dato según el servicio. undefined = inválido; null = no aplica. */
export function limpiarDato(servicio: ServicioId, v: unknown): string | null | undefined {
  if (servicio === "meta_ads") { const r = limpiarCuentaMeta(v); return r === null ? undefined : r; }
  if (servicio === "google_ads") { const r = limpiarCuentaGoogle(v); return r === null ? undefined : r; }
  return null;
}

export const limpiarNota = (v: unknown) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : "";

export type EstadoConexion = "conectada" | "con_error" | "solicitada" | "rechazada" | "sin_conectar";

/** Meta y Google: conectada si la agencia ya guardó la cuenta; si no, el estado de la solicitud. */
export function estadoConexion(servicio: ServicioAnuncios, espacio: { meta_ad_account_id?: string | null; google_ads_customer_id?: string | null; anuncios_error?: string | null }, solicitud: { estado: EstadoSolicitud } | null): EstadoConexion {
  const cuenta = servicio === "meta_ads" ? espacio.meta_ad_account_id : servicio === "google_ads" ? espacio.google_ads_customer_id : null;
  if (cuenta) {
    // El error se guarda como «meta:…», «google:…» o «base:…»: solo marca la tarjeta que falló.
    const err = espacio.anuncios_error ?? "";
    const propio = err.startsWith(servicio === "meta_ads" ? "meta" : "google") || err.startsWith("base");
    return propio ? "con_error" : "conectada";
  }
  if (!solicitud) return "sin_conectar";
  if (solicitud.estado === "atendida") return servicio === "meta_ads" || servicio === "google_ads" ? "sin_conectar" : "conectada";
  return solicitud.estado;
}

/** Cuenta enmascarada para mostrar: solo los últimos 4. */
export const enmascararCuenta = (id: string) => `•••${id.slice(-4)}`;
