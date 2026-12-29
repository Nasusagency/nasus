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

export interface Totales { clics: number; impresiones: number; posicion: number }

/** «68.5» no le dice nada a nadie: Google enseña unos 10 resultados por página. */
export function lugar(posicion: number): { pagina: number; nivel: "primera" | "cerca" | "lejos" } | null {
  if (!(posicion > 0)) return null;
  const pagina = Math.max(1, Math.ceil(Math.round(posicion) / 10));
  return { pagina, nivel: pagina === 1 ? "primera" : pagina === 2 ? "cerca" : "lejos" };
}

/** Google ordena por clics y, con casi todo en 0, queda al azar: primero donde más sales. */
export const porVistas = (f: Fila[]): Fila[] =>
  [...f].sort((a, b) => b.impresiones - a.impresiones || b.clics - a.clics || a.posicion - b.posicion || a.clave.localeCompare(b.clave));

/** La misma página llega varias veces (?ref=, www, http): se suma y la posición se pondera por vistas. */
export function juntarPaginas(f: Fila[]): Fila[] {
  const m = new Map<string, Fila & { peso: number }>();
  for (const x of f) {
    let ruta = x.clave;
    try { ruta = new URL(x.clave).pathname.replace(/(.)\/$/, "$1"); } catch { /* se deja como vino */ }
    const y = m.get(ruta) ?? { clave: ruta, clics: 0, impresiones: 0, posicion: 0, peso: 0 };
    y.clics += x.clics; y.impresiones += x.impresiones; y.peso += x.posicion * x.impresiones;
    m.set(ruta, y);
  }
  return [...m.values()].map(({ peso, ...y }) => ({ ...y, posicion: y.impresiones ? Math.round((peso / y.impresiones) * 10) / 10 : 0 }));
}

export const llevaTuNombre = (busqueda: string) => /nasus/i.test(busqueda);

const veces = (x: number, uno: string, varios: string) => `${x.toLocaleString("es-MX")} ${x === 1 ? uno : varios}`;

/** La lectura en palabras la escribe el código, no la IA. */
export function enPalabras(actual: Totales, anterior: Totales, busquedas: Fila[]): string[] {
  if (!actual.impresiones) return ["En estos días nasus.mx no salió en Google, o Google todavía no publica los datos."];
  const r = [`Saliste ${veces(actual.impresiones, "vez", "veces")} en Google y te dieron ${veces(actual.clics, "clic", "clics")}. ${anterior.impresiones ? `En los días anteriores fueron ${veces(anterior.impresiones, "vez", "veces")} y ${veces(anterior.clics, "clic", "clics")}.` : "De los días anteriores no hay datos."}`];
  const nuevos = busquedas.filter((b) => !llevaTuNombre(b.clave));
  if (nuevos.length) {
    const cuenta = (n: string) => nuevos.filter((b) => lugar(b.posicion)?.nivel === n).length;
    const primera = cuenta("primera"), cerca = cuenta("cerca");
    r.push(`De ${veces(nuevos.length, "búsqueda", "búsquedas")} de gente que no escribió tu nombre, ${primera ? `${primera} te ${primera === 1 ? "enseña" : "enseñan"} en la primera página` : "ninguna te enseña en la primera página"}${cerca ? ` y ${cerca} en la segunda: ahí es donde menos falta para que te vean` : ""}.`);
  }
  return r;
}

export interface EstadoPagina { url: string; indexada: boolean | null; motivo: string; enlace: string | null }
/** `enlace` lo da Google: abre esa página en Search Console, donde está «Solicitar indexación». */
export function estadoPagina(url: string, r: { verdict?: string; coverageState?: string } | null | undefined, enlace?: string): EstadoPagina {
  const seguro = enlace?.startsWith("https://search.google.com/") ? enlace : null;
  if (!r) return { url, indexada: null, motivo: "Google no contestó. Intenta otra vez.", enlace: seguro };
  return { url, indexada: r.verdict === "PASS", motivo: r.coverageState || "Sin detalle", enlace: seguro };
}

/** Tramo de una lista larga: el panel los pide uno tras otro para no pasarse del tiempo de la función. */
export function tramo<T>(lista: T[], desde: unknown, tam: number): { parte: T[]; siguiente: number | null } {
  const d = Number.isInteger(desde) && (desde as number) > 0 ? (desde as number) : 0, fin = d + tam;
  return { parte: lista.slice(d, fin), siguiente: fin < lista.length ? fin : null };
}
