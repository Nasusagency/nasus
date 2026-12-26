/** Search Console (puro): qué propiedad usar, qué fechas pedir y cómo decir el estado de una página. */

export const SCOPE_SC = "https://www.googleapis.com/auth/webmasters";
export const DIAS_SC = [7, 28, 90] as const;
export const diasSc = (v: unknown): (typeof DIAS_SC)[number] => DIAS_SC.find((d) => d === Number(v)) ?? 28;

export interface Sitio { siteUrl: string; permissionLevel?: string }

/** La propiedad de dominio gana a la de prefijo; las no verificadas no sirven. */
export function elegirSitio(sitios: Sitio[], dominio: string): string | null {
  const mias = sitios.filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
  return [`sc-domain:${dominio}`, `https://${dominio}/`, `https://www.${dominio}/`].find((u) => mias.includes(u)) ?? null;
}

const dia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** Google publica los datos con 2 o 3 días de retraso: el periodo termina antier. Trae también el anterior. */
export function periodos(dias: number, ahora = Date.now()): { actual: [string, string]; anterior: [string, string] } {
  const D = 86_400_000, fin = ahora - 2 * D, ini = fin - (dias - 1) * D;
  return { actual: [dia(ini), dia(fin)], anterior: [dia(ini - dias * D), dia(ini - D)] };
}

export interface Fila { clave: string; clics: number; impresiones: number; posicion: number }
export function filas(rows: Array<{ keys?: string[]; clicks?: number; impressions?: number; position?: number }> | undefined): Fila[] {
  return (rows ?? []).map((r) => ({ clave: r.keys?.[0] ?? "", clics: r.clicks ?? 0, impresiones: r.impressions ?? 0, posicion: Math.round((r.position ?? 0) * 10) / 10 }));
}

export interface EstadoPagina { url: string; indexada: boolean | null; motivo: string }
export function estadoPagina(url: string, r: { verdict?: string; coverageState?: string } | null | undefined): EstadoPagina {
  if (!r) return { url, indexada: null, motivo: "Google no contestó. Intenta otra vez." };
  return { url, indexada: r.verdict === "PASS", motivo: r.coverageState || "Sin detalle" };
}
