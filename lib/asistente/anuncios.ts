/**
 * Anuncios del negocio (módulo «anuncios», Pro Max). Puro: sin red ni base.
 * La agencia da de alta la cuenta de Meta y la de Google Ads del cliente; la sincronización diaria guarda
 * gasto, impresiones y clics por campaña y día. Aquí se resumen para WhatsApp, tablero, Excel y PDF.
 */
import { fmtMonto, redondear } from "./core";

export type Plataforma = "meta" | "google";
export interface MetricaAnuncio { plataforma: Plataforma; campana_id: string; campana: string; fecha: string; impresiones: number; clics: number; gasto: number; moneda: string; conversiones?: number; conversaciones?: number; valor?: number }
/** resultados = leads, contactos y compras atribuidos (pixel o formularios); conversaciones = chats iniciados (Meta). */
export interface ResumenCampana { plataforma: Plataforma; campana: string; impresiones: number; clics: number; gasto: number; cpc: number | null; ctr: number | null; moneda: string; dias: number; resultados: number; conversaciones: number; valor: number; costoResultado: number | null }
export interface ResumenAnuncios { campanas: ResumenCampana[]; porPlataforma: Array<Omit<ResumenCampana, "campana" | "dias">>; total: { gasto: number; impresiones: number; clics: number; cpc: number | null; resultados: number; conversaciones: number }; monedas: string[]; conResultados: boolean }

export const NOMBRE_PLATAFORMA: Record<Plataforma, string> = { meta: "Meta (Facebook e Instagram)", google: "Google Ads" };
export const DIAS_ANUNCIOS = 30;

/** Cuenta de Meta: «act_123…» o «123…» → solo dígitos. Vacío = null (quitar). Inválido = undefined. */
export function limpiarCuentaMeta(v: unknown): string | null | undefined {
  if (typeof v !== "string" || !v.trim()) return null;
  const id = v.trim().replace(/^act_/i, "");
  return /^\d{5,20}$/.test(id) ? id : undefined;
}
/** Cliente de Google Ads: «123-456-7890» → 10 dígitos. Vacío = null (quitar). Inválido = undefined. */
export function limpiarCuentaGoogle(v: unknown): string | null | undefined {
  if (typeof v !== "string" || !v.trim()) return null;
  const id = v.replace(/[\s-]/g, "");
  return /^\d{10}$/.test(id) ? id : undefined;
}

const cpc = (gasto: number, clics: number) => (clics > 0 ? redondear(gasto / clics, 2) : null);
/** Costo por resultado: chats y leads cuentan igual; sin resultados no hay costo (nunca se inventa). */
const porResultado = (gasto: number, resultados: number, conversaciones: number) => cpc(gasto, resultados + conversaciones);

export function resumirAnuncios(filas: MetricaAnuncio[], desde: string): ResumenAnuncios {
  const campanas = new Map<string, ResumenCampana & { _dias: Set<string> }>();
  for (const f of filas) {
    if (f.fecha < desde) continue;
    const k = `${f.plataforma}:${f.campana_id}`;
    const c = campanas.get(k) ?? { plataforma: f.plataforma, campana: f.campana, impresiones: 0, clics: 0, gasto: 0, cpc: null, ctr: null, moneda: f.moneda, dias: 0, resultados: 0, conversaciones: 0, valor: 0, costoResultado: null, _dias: new Set<string>() };
    c.impresiones += f.impresiones; c.clics += f.clics; c.gasto += f.gasto;
    c.resultados += f.conversiones ?? 0; c.conversaciones += f.conversaciones ?? 0; c.valor += f.valor ?? 0;
    if (f.gasto > 0 || f.impresiones > 0) c._dias.add(f.fecha);
    campanas.set(k, c);
  }
  const lista = [...campanas.values()].map(({ _dias, ...c }) => ({
    ...c, gasto: redondear(c.gasto, 2), cpc: cpc(c.gasto, c.clics), ctr: c.impresiones > 0 ? redondear(c.clics / c.impresiones, 4) : null, dias: _dias.size,
    resultados: redondear(c.resultados, 2), valor: redondear(c.valor, 2), costoResultado: porResultado(c.gasto, c.resultados, c.conversaciones),
  })).filter((c) => c.gasto > 0 || c.impresiones > 0).sort((a, b) => b.gasto - a.gasto);
  const porPlataforma = (["meta", "google"] as const).map((p) => {
    const cs = lista.filter((c) => c.plataforma === p);
    const gasto = redondear(cs.reduce((s, c) => s + c.gasto, 0), 2), clics = cs.reduce((s, c) => s + c.clics, 0), impresiones = cs.reduce((s, c) => s + c.impresiones, 0);
    const resultados = redondear(cs.reduce((s, c) => s + c.resultados, 0), 2), conversaciones = cs.reduce((s, c) => s + c.conversaciones, 0), valor = redondear(cs.reduce((s, c) => s + c.valor, 0), 2);
    return { plataforma: p, gasto, clics, impresiones, cpc: cpc(gasto, clics), ctr: impresiones ? redondear(clics / impresiones, 4) : null, moneda: cs[0]?.moneda ?? "MXN", resultados, conversaciones, valor, costoResultado: porResultado(gasto, resultados, conversaciones) };
  }).filter((p) => p.impresiones > 0 || p.gasto > 0);
  const gasto = redondear(lista.reduce((s, c) => s + c.gasto, 0), 2), clics = lista.reduce((s, c) => s + c.clics, 0);
  const resultados = redondear(lista.reduce((s, c) => s + c.resultados, 0), 2), conversaciones = lista.reduce((s, c) => s + c.conversaciones, 0);
  return { campanas: lista, porPlataforma, total: { gasto, impresiones: lista.reduce((s, c) => s + c.impresiones, 0), clics, cpc: cpc(gasto, clics), resultados, conversaciones }, monedas: [...new Set(lista.map((c) => c.moneda))], conResultados: resultados + conversaciones > 0 };
}

const n = (v: number) => v.toLocaleString("es-MX");
/** Monto con su moneda si no es MXN. */
export const fmtGasto = (v: number, moneda = "MXN") => (moneda === "MXN" ? fmtMonto(v) : `${fmtMonto(v)} ${moneda}`);

export function formatearAnuncios(r: ResumenAnuncios, dias: number, conectado: { meta: boolean; google: boolean }): string {
  if (!conectado.meta && !conectado.google) return "Todavía no tenemos conectadas tus cuentas de anuncios. Nuestro equipo las conecta contigo: escríbenos y lo hacemos.";
  if (!r.campanas.length) return `📣 En los últimos ${dias} días no hubo gasto ni impresiones en tus anuncios.`;
  const plataformas = r.porPlataforma.map((p) => `${NOMBRE_PLATAFORMA[p.plataforma]}: ${fmtGasto(p.gasto, p.moneda)} · ${n(p.impresiones)} impresiones · ${n(p.clics)} clics${p.cpc != null ? ` · ${fmtGasto(p.cpc, p.moneda)} por clic` : ""}${textoResultados(p, p.moneda)}`);
  const top = r.campanas.slice(0, 5).map((c, i) => `${i + 1}. ${c.campana} (${c.plataforma === "meta" ? "Meta" : "Google"}): ${fmtGasto(c.gasto, c.moneda)} · ${n(c.clics)} clics${c.cpc != null ? ` · ${fmtGasto(c.cpc, c.moneda)}/clic` : ""}${textoResultados(c, c.moneda)}`);
  const total = r.monedas.length === 1 && r.porPlataforma.length > 1 ? `\nTotal: ${fmtGasto(r.total.gasto, r.monedas[0])} · ${n(r.total.clics)} clics` : "";
  return `📣 Tus anuncios, últimos ${dias} días:\n${plataformas.join("\n")}${total}\n\nCampañas que más gastaron:\n${top.join("\n")}${r.campanas.length > 5 ? `\n…y ${r.campanas.length - 5} más en tu TABLERO.` : ""}${r.conResultados ? "" : "\n\nPara saber cuántos clientes te trae cada anuncio hay que conectar el pixel a tu sitio web. Nuestro equipo lo hace contigo: escríbenos."}`;
}

/** «· 12 resultados · 4 chats · $35.00 c/u»: solo si hubo (con pixel o formularios). */
export function textoResultados(x: { resultados: number; conversaciones: number; costoResultado: number | null; valor: number }, moneda: string): string {
  if (!x.resultados && !x.conversaciones) return "";
  const partes = [x.resultados ? `${n(x.resultados)} resultados` : "", x.conversaciones ? `${n(x.conversaciones)} chats` : "", x.costoResultado != null ? `${fmtGasto(x.costoResultado, moneda)} c/u` : "", x.valor ? `ventas por ${fmtGasto(x.valor, moneda)}` : ""];
  return ` · ${partes.filter(Boolean).join(" · ")}`;
}

/** Fecha AAAA-MM-DD de hace `dias` días (UTC, igual que las fechas de las plataformas). */
export const desdeHace = (dias: number, ahora: Date = new Date()) => new Date(ahora.getTime() - (dias - 1) * 86_400_000).toISOString().slice(0, 10);
