/**
 * Precios APROXIMADOS en USD por millón de tokens, para estimar el gasto en el tablero /admin/consumo.
 * Son una referencia, no una factura: verifícalos en la página de precios de cada proveedor y ajústalos aquí.
 * Un modelo que no aparezca en la lista se cuenta (tokens) pero sin costo estimado.
 */
export const PRECIOS_REVISADOS = "2026-12";

type Precio = { entrada: number; salida: number; cacheLectura?: number; cacheEscritura?: number };

// Se busca por prefijo del nombre del modelo, de lo más específico a lo más general.
const PRECIOS: Array<[string, Precio]> = [
  ["claude-opus-5-5", { entrada: 4, salida: 20, cacheLectura: 0.2, cacheEscritura: 5 }],
  ["claude-haiku-5-5", { entrada: 0.1, salida: 0.5, cacheLectura: 0.01, cacheEscritura: 0.125 }], // prompts ≤100K tokens
  ["claude-haiku-4-5", { entrada: 1, salida: 5, cacheLectura: 0.1, cacheEscritura: 1.25 }],
  ["claude-sonnet-5-", { entrada: 2, salida: 10, cacheLectura: 0.1, cacheEscritura: 2.5 }],
  ["claude-sonnet-4-5", { entrada: 3, salida: 15, cacheLectura: 0.3, cacheEscritura: 3.75 }],
  ["claude-sonnet", { entrada: 3, salida: 15, cacheLectura: 0.3, cacheEscritura: 3.75 }],
  ["openai/gpt-oss-120b", { entrada: 0.15, salida: 0.75 }],
  ["text-embedding-3-small", { entrada: 0.02, salida: 0 }],
  ["gpt-4o-mini-transcribe", { entrada: 3, salida: 5 }], // audio de entrada / texto de salida (~US$0.003 por minuto)
];

/** GPT-Live cobra por tiempo, no por tokens. */
export const USD_MINUTO_VOZ = 0.05;

export type UsoTokens = { input: number; output: number; cacheRead?: number; cacheWrite?: number };

/** Costo estimado en USD, o null si no hay precio para ese modelo. */
export function estimarCostoUsd(model: string, uso: UsoTokens): number | null {
  const precio = PRECIOS.find(([prefijo]) => model.startsWith(prefijo))?.[1];
  if (!precio) return null;
  // En Anthropic, input_tokens ya excluye los tokens de caché: se cobran aparte a su propia tarifa.
  const costo =
    (uso.input * precio.entrada +
      uso.output * precio.salida +
      (uso.cacheRead ?? 0) * (precio.cacheLectura ?? precio.entrada) +
      (uso.cacheWrite ?? 0) * (precio.cacheEscritura ?? precio.entrada)) / 1_000_000;
  return Math.round(costo * 1_000_000) / 1_000_000;
}
