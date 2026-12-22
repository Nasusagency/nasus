import "server-only";
import { getAnthropic } from "@/lib/anthropic/client";
import type { Articulo } from "@/lib/articulos/core";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { CLAUDE_HAIKU_MODEL } from "@/lib/llm/provider";
import { ESQUEMA_NOTICIERO, leerSalida, mensajeIa, PROMPT_NOTICIERO, type SalidaIa } from "./core";

/** Una llamada corta a Haiku. Null si falla o se niega: quien llama tiene un texto sin IA de respaldo. */
export async function pedirIa(p: { actual: Articulo; articulos: Articulo[]; texto: string; giro: string | null; historial?: { de: "persona" | "nasus"; texto: string }[] }): Promise<SalidaIa | null> {
  try {
    const res = await getAnthropic().messages.create({
      model: CLAUDE_HAIKU_MODEL, max_tokens: 800, thinking: { type: "disabled" },
      system: [{ type: "text", text: PROMPT_NOTICIERO, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: mensajeIa({ ...p, historial: p.historial ?? [] }) }],
      output_config: { format: { type: "json_schema", schema: ESQUEMA_NOTICIERO } },
    }, { timeout: 10_000, maxRetries: 0 });
    registrarConsumo({ provider: "anthropic", model: CLAUDE_HAIKU_MODEL, feature: "noticiero", ...usoAnthropic(res.usage) });
    if ((res.stop_reason as string) !== "end_turn") return null;
    return leerSalida(res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join(""), p.articulos);
  } catch (err) {
    console.error("[noticiero] ia", err instanceof Error ? err.name : "error");
    return null;
  }
}

/** Pasos para una nota: los que ya trae el artículo o, si faltan o hay un giro que aprovechar, los de la IA. */
export async function pasosDe(a: Articulo, giro: string | null): Promise<string[]> {
  if (a.pasos.length && !giro) return a.pasos;
  const r = await pedirIa({ actual: a, articulos: [a], giro, texto: "Mándame esta nota y cómo la aplico." });
  return r?.pasos.length ? r.pasos : a.pasos;
}
