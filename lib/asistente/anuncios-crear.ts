/**
 * Lanzar anuncios en Meta (puro, docs/asistente-anuncios-meta.md). Fase 1: conectar la cuenta publicitaria
 * del negocio con su propio permiso. Los topes ya quedan aquí para que las fases siguientes los usen desde código,
 * nunca desde el prompt.
 */
import type { Plan } from "./core";

/** Topes por plan (MXN). El dueño puede bajarlos, nunca subirlos. */
export const TOPES_ANUNCIOS: Record<Plan, { diario: number; porCampana: number; dias: number; activas: number } | null> = {
  basica: null,
  pro: null,
  promax: { diario: 500, porCampana: 5000, dias: 30, activas: 3 },
};

/** Cuántas cuentas publicitarias puede conectar un espacio. */
export const MAX_CUENTAS_ANUNCIOS = 5;

export interface CuentaAnunciosMeta { cuentaId: string; nombre: string | null; moneda: string | null; zonaHoraria: string | null; estadoMeta: number | null }

const limpio = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) || null : null;

/** «act_123» o «123» → «123»; cualquier otra cosa → null. */
export function limpiarCuentaAds(v: unknown): string | null {
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim().replace(/^act_/i, "") : "";
  return /^[0-9]{5,20}$/.test(s) ? s : null;
}

/** Lo que regresa /me/adaccounts → cuentas limpias, sin repetidas y hasta el máximo. */
export function transformarCuentasAds(data: unknown, max = MAX_CUENTAS_ANUNCIOS): CuentaAnunciosMeta[] {
  const out: CuentaAnunciosMeta[] = [];
  for (const c of Array.isArray(data) ? data as Record<string, unknown>[] : []) {
    const cuentaId = limpiarCuentaAds(c?.account_id ?? c?.id);
    if (!cuentaId || out.some((x) => x.cuentaId === cuentaId)) continue;
    const moneda = typeof c.currency === "string" && /^[A-Z]{3}$/.test(c.currency) ? c.currency : null;
    const estado = typeof c.account_status === "number" && Number.isInteger(c.account_status) ? c.account_status : null;
    out.push({ cuentaId, nombre: limpio(c.name, 120), moneda, zonaHoraria: limpio(c.timezone_name, 60), estadoMeta: estado });
    if (out.length >= max) break;
  }
  return out;
}

/** account_status de Meta → texto para el dueño. Solo 1 (activa) puede lanzar anuncios. */
export function textoEstadoCuenta(estado: number | null): { ok: boolean; txt: string } {
  switch (estado) {
    case 1: return { ok: true, txt: "Activa" };
    case 2: return { ok: false, txt: "Desactivada por Meta" };
    case 3: return { ok: false, txt: "Tiene un pago pendiente en Meta" };
    case 7: return { ok: false, txt: "En revisión de Meta" };
    case 8: return { ok: false, txt: "Pendiente de liquidar en Meta" };
    case 9: return { ok: false, txt: "En periodo de gracia" };
    case 100: case 101: return { ok: false, txt: "Cerrada" };
    default: return { ok: false, txt: "Revisa la cuenta en Meta" };
  }
}

/** Errores que se le muestran al dueño al regresar de Meta (código → texto). */
export const ERRORES_ANUNCIOS: Record<string, string> = {
  cancelado: "Cancelaste el permiso. Puedes intentarlo de nuevo cuando quieras.",
  sin_cuentas: "No encontramos cuentas publicitarias. Crea una en Meta (con tarjeta) y vuelve a intentarlo.",
  vencido: "El permiso tardó demasiado. Vuelve a intentarlo.",
  no_incluido: "Lanzar anuncios desde Nasus viene en Pro Max con el módulo de anuncios encendido.",
  no_disponible: "Lanzar anuncios desde Nasus todavía no está disponible.",
  sin_permiso: "Solo el dueño o un encargado, con su propia sesión, pueden conectar la cuenta.",
  fallo: "Meta no respondió como esperábamos. Intenta de nuevo en un momento.",
};
