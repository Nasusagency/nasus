/**
 * Conexiones del negocio (puro). Las de anuncios se piden desde el tablero y las aprueba la agencia:
 * un ID escrito por el cliente nunca se usa directo (podría ser de otra cuenta compartida con Nasus).
 */
import { limpiarCuentaGoogle, limpiarCuentaMeta } from "./anuncios";

export type ServicioId = "meta_ads" | "google_ads" | "tiktok_ads" | "chatgpt_ads";
export type EstadoSolicitud = "solicitada" | "rechazada" | "atendida";

export interface ServicioInfo { id: ServicioId; nombre: string; descripcion: string; dato: { etiqueta: string; ejemplo: string } | null; pasos: string[] }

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

export const esServicioId = (v: unknown): v is ServicioId => SERVICIOS.some((s) => s.id === v);

/** Limpia el dato según el servicio. undefined = inválido; null = no aplica. */
export function limpiarDato(servicio: ServicioId, v: unknown): string | null | undefined {
  if (servicio === "meta_ads") { const r = limpiarCuentaMeta(v); return r === null ? undefined : r; }
  if (servicio === "google_ads") { const r = limpiarCuentaGoogle(v); return r === null ? undefined : r; }
  return null;
}

export const limpiarNota = (v: unknown) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) : "";

export type EstadoConexion = "conectada" | "con_error" | "solicitada" | "rechazada" | "sin_conectar";

/** Meta y Google: conectada si la agencia ya guardó la cuenta; si no, el estado de la solicitud. */
export function estadoConexion(servicio: ServicioId, espacio: { meta_ad_account_id?: string | null; google_ads_customer_id?: string | null; anuncios_error?: string | null }, solicitud: { estado: EstadoSolicitud } | null): EstadoConexion {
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
