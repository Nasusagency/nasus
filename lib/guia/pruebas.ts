/**
 * Pruebas controladas del Laberinto (lógica pura, sin base de datos).
 *
 * Una prueba es una ventana de tiempo: inicio → fin (o, si nadie la terminó,
 * inicio + DURACION_MAX_MS). Las visitas dentro de la ventana más MARGEN_MS se
 * atribuyen a la prueba y no cuentan como orgánicas. Los navegadores comunes no
 * se excluyen: una persona real puede coincidir en la ventana; los agentes de IA
 * (aunque no se identifiquen, como Gemini) caen en otros tipos.
 */
export const ASISTENTES = [
  ["chatgpt", "ChatGPT"], ["claude", "Claude"], ["gemini", "Gemini"],
  ["perplexity", "Perplexity"], ["copilot", "Copilot"], ["otro", "Otro"],
] as const;
export const INTENCIONES = [
  ["precio", "Precio"], ["contacto", "Contacto"], ["servicios", "Servicios"],
  ["comparacion", "Comparación"], ["neutra", "Neutra"], ["otra", "Otra"],
] as const;
export const RESULTADOS = [
  ["visito", "Visitó el sitio"], ["respondio_sin_visitar", "Respondió sin visitar"],
  ["no_encontro", "No encontró a Nasus"], ["error", "Error del asistente"],
] as const;

export type Asistente = (typeof ASISTENTES)[number][0];
export type Intencion = (typeof INTENCIONES)[number][0];
export type Resultado = (typeof RESULTADOS)[number][0];

export const DURACION_MAX_MS = 30 * 60_000;
export const MARGEN_MS = 2 * 60_000;

export type Prueba = {
  id: number; inicio: string; fin: string | null; asistente: Asistente; intencion: Intencion;
  guion: string; resultado: Resultado | null; notas: string | null;
};

/** Empresa detrás de cada agente o robot identificado. */
const EMPRESA_DE_AGENTE: Record<string, string> = {
  "ChatGPT-User": "openai", "OAI-SearchBot": "openai", "GPTBot": "openai",
  "Claude-User": "anthropic", "Claude-SearchBot": "anthropic", "ClaudeBot": "anthropic", "anthropic-ai": "anthropic",
  "Perplexity-User": "perplexity", "PerplexityBot": "perplexity",
  "Gemini": "google", "Google-CloudVertexBot": "google", "GoogleOther": "google", "Googlebot": "google",
  "Bingbot": "microsoft",
  "meta-externalagent": "meta", "meta-externalfetcher": "meta", "facebookexternalhit": "meta",
  "Applebot": "apple", "Amazonbot": "amazon", "Bytespider": "bytedance", "CCBot": "commoncrawl",
  "DuckAssistBot": "duckduckgo", "DuckDuckBot": "duckduckgo", "MistralAI-User": "mistral", "cohere-ai": "cohere",
  "YandexBot": "yandex", "Baiduspider": "baidu", "PetalBot": "huawei",
  "AhrefsBot": "seo", "SemrushBot": "seo", "MJ12bot": "seo", "DotBot": "seo",
};

/** Empresa de cada asistente que se prueba («otro» no filtra). */
export const EMPRESA_DE_ASISTENTE: Record<Asistente, string | null> = {
  chatgpt: "openai", claude: "anthropic", gemini: "google", perplexity: "perplexity", copilot: "microsoft", otro: null,
};

/**
 * Robots con los que cada empresa arma el índice del que su asistente responde «de memoria».
 * Su última lectura antes de la prueba dice qué versión del sitio pudo usar.
 */
export const INDEXADORES: Record<Asistente, string[]> = {
  chatgpt: ["OAI-SearchBot", "GPTBot"], claude: ["Claude-SearchBot", "ClaudeBot"], gemini: ["Googlebot", "Google-CloudVertexBot", "GoogleOther"],
  perplexity: ["PerplexityBot"], copilot: ["Bingbot"], otro: [],
};

/**
 * ¿Puede esta visita ser del asistente probado? Un robot que se identifica como de otra
 * empresa no (p. ej. OAI-SearchBot durante una prueba de Gemini). Los no identificados sí:
 * Gemini no siempre dice quién es.
 */
export function puedeSerDe(agente: string | null, asistente: Asistente | undefined): boolean {
  const esperada = asistente ? EMPRESA_DE_ASISTENTE[asistente] : null;
  const empresa = agente ? EMPRESA_DE_AGENTE[agente] : undefined;
  return !esperada || !empresa || empresa === esperada;
}

/** Tipos de visitante que una ventana de prueba saca de la cuenta orgánica. */
export function tipoExcluible(tipo: string): boolean {
  return tipo !== "navegador";
}

export function ventana(p: Pick<Prueba, "inicio" | "fin">, ahora = Date.now()): [number, number] {
  const ini = Date.parse(p.inicio);
  const fin = p.fin ? Date.parse(p.fin) : Math.min(ahora, ini + DURACION_MAX_MS);
  return [ini, fin + MARGEN_MS];
}

/** Id de la prueba a la que pertenece una visita, o null si es orgánica. */
type PruebaVentana = Pick<Prueba, "id" | "inicio" | "fin"> & { asistente?: Asistente };
type VisitaVentana = { ts: string; tipo_visitante: string; agente?: string | null };

export function pruebaDeVisita(v: VisitaVentana, pruebas: PruebaVentana[], ahora = Date.now()): number | null {
  if (!tipoExcluible(v.tipo_visitante)) return null;
  const t = Date.parse(v.ts);
  for (const p of pruebas) {
    const [a, b] = ventana(p, ahora);
    if (t >= a && t <= b && puedeSerDe(v.agente ?? null, p.asistente)) return p.id;
  }
  return null;
}

/** Separa visitas en orgánicas y de prueba. */
export function separarPruebas<T extends VisitaVentana>(rows: T[], pruebas: PruebaVentana[], ahora = Date.now()) {
  const organicas: T[] = [];
  const dePrueba: (T & { prueba: number })[] = [];
  for (const r of rows) {
    const id = pruebas.length ? pruebaDeVisita(r, pruebas, ahora) : null;
    if (id === null) organicas.push(r); else dePrueba.push({ ...r, prueba: id });
  }
  return { organicas, dePrueba };
}

const enLista = <K extends string>(lista: readonly (readonly [K, string])[], v: unknown): v is K => typeof v === "string" && lista.some(([k]) => k === v);

export function validarNueva(b: { asistente?: unknown; intencion?: unknown; guion?: unknown }): { ok: true; asistente: Asistente; intencion: Intencion; guion: string } | { ok: false; error: string } {
  if (!enLista(ASISTENTES, b.asistente)) return { ok: false, error: "asistente" };
  if (!enLista(INTENCIONES, b.intencion)) return { ok: false, error: "intencion" };
  const guion = typeof b.guion === "string" ? b.guion.replace(/\s+/g, " ").trim() : "";
  if (!guion || guion.length > 500) return { ok: false, error: "guion" };
  return { ok: true, asistente: b.asistente, intencion: b.intencion, guion };
}

export function validarResultado(v: unknown): Resultado | null | undefined {
  if (v === null || v === "") return null;
  return enLista(RESULTADOS, v) ? v : undefined;
}
