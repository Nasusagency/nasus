/**
 * Redes sociales del negocio (puro, docs/asistente-redes-sociales.md). Fase 1: conectar cuentas.
 * Cada red se conecta con el inicio de sesión de esa red (OAuth). Un proveedor puede dar varias redes:
 * Meta conecta Facebook (páginas) e Instagram (cuentas profesionales ligadas a esas páginas) de una vez.
 */
import type { Plan } from "./core";

export type RedId = "facebook" | "instagram" | "threads" | "youtube" | "tiktok" | "x" | "linkedin" | "pinterest";
export type ProveedorId = "meta" | "threads" | "google" | "tiktok" | "x" | "linkedin" | "pinterest";

export interface RedInfo { id: RedId; nombre: string; icono: string; proveedor: ProveedorId; desde: Plan; descripcion: string; requisito?: string }

export const REDES: RedInfo[] = [
  { id: "facebook", nombre: "Facebook", icono: "📘", proveedor: "meta", desde: "pro", descripcion: "Publica en la página de tu negocio.", requisito: "Necesitas ser administrador de la página." },
  { id: "instagram", nombre: "Instagram", icono: "📸", proveedor: "meta", desde: "pro", descripcion: "Fotos, carruseles y reels.", requisito: "Tu cuenta debe ser profesional (empresa o creador) y estar ligada a tu página de Facebook." },
  { id: "threads", nombre: "Threads", icono: "🧵", proveedor: "threads", desde: "pro", descripcion: "Textos cortos con foto o video." },
  { id: "youtube", nombre: "YouTube", icono: "▶️", proveedor: "google", desde: "promax", descripcion: "Videos y Shorts de tu canal." },
  { id: "tiktok", nombre: "TikTok", icono: "🎵", proveedor: "tiktok", desde: "promax", descripcion: "Te dejamos el video listo en tu TikTok; lo publicas con un toque." },
  { id: "x", nombre: "X (Twitter)", icono: "𝕏", proveedor: "x", desde: "promax", descripcion: "Fotos y videos con texto." },
  { id: "linkedin", nombre: "LinkedIn", icono: "💼", proveedor: "linkedin", desde: "promax", descripcion: "Publica en tu perfil.", requisito: "Por ahora tu perfil; las páginas de empresa vienen después." },
  { id: "pinterest", nombre: "Pinterest", icono: "📌", proveedor: "pinterest", desde: "promax", descripcion: "Pines en tus tableros." },
];

export const esRedId = (v: unknown): v is RedId => REDES.some((r) => r.id === v);
export const esProveedorId = (v: unknown): v is ProveedorId => ["meta", "threads", "google", "tiktok", "x", "linkedin", "pinterest"].includes(v as string);
export const redInfo = (id: RedId) => REDES.find((r) => r.id === id)!;
export const redesDe = (p: ProveedorId) => REDES.filter((r) => r.proveedor === p).map((r) => r.id);

const NIVEL: Record<Plan, number> = { basica: 0, pro: 1, promax: 2 };
export const redIncluida = (plan: Plan, id: RedId) => NIVEL[plan] >= NIVEL[redInfo(id).desde];

/** Servicio de «Avísame cuando esté» en asistente_conexiones. */
export type ServicioRed = `red_${RedId}`;
export const servicioRed = (id: RedId): ServicioRed => `red_${id}`;

// ── Cuentas ─────────────────────────────────────────────────────────────────

/** Lo que regresa cada proveedor al conectar: una o varias cuentas con su token (va directo a Vault). */
export interface CuentaConectada { red: RedId; cuentaId: string; nombre: string | null; token: TokenRed }
export interface TokenRed { access: string; refresh?: string | null; expira?: string | null; /** Cuándo deja de servir si nadie la renueva (Threads, LinkedIn, Pinterest). */ caduca?: string | null; extra?: Record<string, string> }

export const limpiarCuentaId = (v: unknown) => typeof v === "string" && /^[A-Za-z0-9_.-]{1,80}$/.test(v) ? v : null;
export const limpiarNombre = (v: unknown) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || null : null;
export const claveVault = (espacioId: string, red: RedId, cuentaId: string) => `${espacioId}:${red}:${cuentaId}`;

/** Lo que se guarda como vencimiento de la cuenta: con renovación automática no vence. */
export const vencimiento = (t: TokenRed): string | null => t.caduca ?? (t.refresh ? null : t.expira ?? null);

/** Fecha ISO a partir de «expira en N segundos». */
export const expiraEn = (segundos: unknown, ahora = Date.now()) => typeof segundos === "number" && segundos > 0 ? new Date(ahora + segundos * 1000).toISOString() : null;

/** Errores que se le muestran al dueño al regresar (código → texto). */
export const ERRORES_REDES: Record<string, string> = {
  cancelado: "Cancelaste el permiso. Puedes intentarlo de nuevo cuando quieras.",
  sin_cuentas: "No encontramos cuentas para conectar. Revisa los requisitos de la tarjeta.",
  sin_instagram: "Conectamos tu página, pero no tiene una cuenta de Instagram profesional ligada.",
  vencido: "El permiso tardó demasiado. Vuelve a intentarlo.",
  no_incluido: "Tu plan no incluye esta red o el módulo de redes está apagado.",
  no_disponible: "Esta red todavía no se puede conectar. Pide que te avisemos.",
  sin_permiso: "Solo el dueño o un encargado, con su propia sesión, pueden conectar redes.",
  fallo: "La red no respondió como esperábamos. Intenta de nuevo en un momento.",
};
