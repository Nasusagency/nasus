import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import sitemap from "@/app/sitemap";
import { credenciales, redirectUri } from "./meet";
import { SCOPE_SC, elegirSitio, estadoPagina, filas, juntarPaginas, periodos, porVistas, tramo, type EstadoPagina, type Fila, type Sitio, type Totales } from "./search-console-core";

/**
 * Search Console de nasus.mx en /admin/buscador. No guarda métricas: las pide a Google al abrir. El refresh token
 * vive solo en Vault. Las búsquedas las escribió cualquiera: son datos, nunca instrucciones. En consola solo códigos.
 */
const WM = "https://www.googleapis.com/webmasters/v3";
const INSPECCION = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect";
const DOMINIO = "nasus.mx";
const SITEMAP = `https://${DOMINIO}/sitemap.xml`;
const TRAMO = 20, A_LA_VEZ = 10;

export function urlConsentimientoSc(state: string): string | null {
  const c = credenciales();
  if (!c) return null;
  const q = new URLSearchParams({ client_id: c.id, redirect_uri: redirectUri(), response_type: "code", scope: SCOPE_SC, access_type: "offline", prompt: "consent select_account", state });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function canjearCodigoSc(code: string): Promise<boolean> {
  const c = credenciales(), db = createServiceClient();
  if (!c || !db) return false;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secret, redirect_uri: redirectUri(), grant_type: "authorization_code" }),
  }).catch(() => null);
  if (!res?.ok) { console.error(`[search-console] canje_fallo ${res?.status ?? "red"}`); return false; }
  const data = await res.json().catch(() => ({})) as { refresh_token?: string; scope?: string };
  // La persona puede desmarcar la casilla del permiso: sin él no se guarda nada.
  if (!data.refresh_token || !data.scope?.split(" ").includes(SCOPE_SC)) { console.error("[search-console] sin_permiso"); return false; }
  const { error } = await db.rpc("google_sc_token_guardar", { token: data.refresh_token });
  if (error) { console.error(`[search-console] vault_fallo code=${error.code}`); return false; }
  return true;
}

export class ScError extends Error {}

async function acceso(): Promise<string> {
  const c = credenciales(), db = createServiceClient();
  if (!c || !db) throw new ScError("sin_credenciales");
  const { data: refresh, error } = await db.rpc("google_sc_token_leer");
  if (error) throw new ScError("base");
  if (typeof refresh !== "string" || !refresh) throw new ScError("sin_conectar");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: refresh, grant_type: "refresh_token" }),
  }).catch(() => null);
  const data = await res?.json().catch(() => null) as { access_token?: string } | null;
  if (!res?.ok || !data?.access_token) throw new ScError(res && res.status < 500 ? "permiso_vencido" : "google");
  return data.access_token;
}

async function pedir<T>(token: string, url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? "GET", signal: AbortSignal.timeout(20_000), cache: "no-store",
    headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  }).catch(() => null);
  // 403 suele ser la API sin activar en Google Cloud.
  if (!res?.ok) { console.error(`[search-console] http ${res?.status ?? "red"}`); throw new ScError(res?.status === 403 ? "api_o_permiso" : "google"); }
  const t = await res.text();
  return (t ? JSON.parse(t) : {}) as T;
}

async function propiedad(token: string): Promise<string> {
  const r = await pedir<{ siteEntry?: Sitio[] }>(token, `${WM}/sites`);
  const s = elegirSitio(r.siteEntry ?? [], DOMINIO);
  if (!s) throw new ScError("sin_propiedad");
  return s;
}

export interface Resumen {
  dias: number; desde: string; hasta: string; actual: Totales; anterior: Totales;
  busquedas: Fila[]; paginas: Fila[]; sitemaps: Array<{ ruta: string; enviado: string | null; leido: string | null; errores: number; avisos: number }>;
}
export type Lectura = { ok: true; datos: Resumen } | { ok: false; motivo: string };

export async function leerSearchConsole(dias: number): Promise<Lectura> {
  try {
    const token = await acceso(), sitio = encodeURIComponent(await propiedad(token)), p = periodos(dias);
    const consulta = ([startDate, endDate]: [string, string], dimensions: string[]) =>
      pedir<{ rows?: Parameters<typeof filas>[0] }>(token, `${WM}/sites/${sitio}/searchAnalytics/query`, { method: "POST", body: { startDate, endDate, dimensions, rowLimit: 250 } });
    const [actual, anterior, busquedas, paginas, mapas] = await Promise.all([
      consulta(p.actual, []), consulta(p.anterior, []), consulta(p.actual, ["query"]), consulta(p.actual, ["page"]),
      pedir<{ sitemap?: Array<{ path: string; lastSubmitted?: string; lastDownloaded?: string; errors?: string; warnings?: string }> }>(token, `${WM}/sites/${sitio}/sitemaps`),
    ]);
    const total = (r: { rows?: Parameters<typeof filas>[0] }): Totales => filas(r.rows)[0] ?? { clics: 0, impresiones: 0, posicion: 0 };
    return { ok: true, datos: {
      dias, desde: p.actual[0], hasta: p.actual[1], actual: total(actual), anterior: total(anterior), busquedas: porVistas(filas(busquedas.rows)), paginas: porVistas(juntarPaginas(filas(paginas.rows))),
      sitemaps: (mapas.sitemap ?? []).map((m) => ({ ruta: m.path, enviado: m.lastSubmitted ?? null, leido: m.lastDownloaded ?? null, errores: Number(m.errors ?? 0), avisos: Number(m.warnings ?? 0) })),
    } };
  } catch (err) {
    return { ok: false, motivo: err instanceof ScError ? err.message : "google" };
  }
}

export async function enviarSitemap(): Promise<void> {
  const token = await acceso(), sitio = await propiedad(token);
  await pedir(token, `${WM}/sites/${encodeURIComponent(sitio)}/sitemaps/${encodeURIComponent(SITEMAP)}`, { method: "PUT" });
}

/** Pregunta página por página (Google da 2,000 al día) por todo el sitemap, lo más importante primero y por tramos. */
export async function revisarIndexacion(desde: unknown): Promise<{ paginas: EstadoPagina[]; siguiente: number | null; total: number }> {
  const token = await acceso(), [siteUrl, mapa] = await Promise.all([propiedad(token), sitemap()]);
  const urls = mapa.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)).map((m) => m.url);
  const { parte, siguiente } = tramo(urls, desde, TRAMO), paginas: EstadoPagina[] = [];
  for (let i = 0; i < parte.length; i += A_LA_VEZ) {
    paginas.push(...await Promise.all(parte.slice(i, i + A_LA_VEZ).map(async (url) => {
      const r = await pedir<{ inspectionResult?: { inspectionResultLink?: string; indexStatusResult?: { verdict?: string; coverageState?: string } } }>(token, INSPECCION, { method: "POST", body: { inspectionUrl: url, siteUrl, languageCode: "es-MX" } }).catch(() => null);
      return estadoPagina(url, r?.inspectionResult?.indexStatusResult, r?.inspectionResult?.inspectionResultLink);
    })));
  }
  return { paginas, siguiente, total: urls.length };
}
