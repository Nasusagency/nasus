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
export function pruebaDeVisita(v: { ts: string; tipo_visitante: string }, pruebas: Pick<Prueba, "id" | "inicio" | "fin">[], ahora = Date.now()): number | null {
  if (!tipoExcluible(v.tipo_visitante)) return null;
  const t = Date.parse(v.ts);
  for (const p of pruebas) {
    const [a, b] = ventana(p, ahora);
    if (t >= a && t <= b) return p.id;
  }
  return null;
}

/** Separa visitas en orgánicas y de prueba. */
export function separarPruebas<T extends { ts: string; tipo_visitante: string }>(rows: T[], pruebas: Pick<Prueba, "id" | "inicio" | "fin">[], ahora = Date.now()) {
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
