import "server-only";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Registro de consumo de IA (tabla ai_usage_log, migración 0027).
 *
 * Solo guarda conteos: proveedor, modelo, función y tokens. Nunca el contenido de los mensajes, nombres ni
 * números. Nunca lanza ni se espera: una falla al registrar no debe afectar la respuesta al usuario, y
 * tampoco escribe nada en consola.
 */
export type RegistroConsumo = {
  provider: "anthropic" | "groq" | "openai";
  model: string;
  /** Función del producto que hizo la llamada, p. ej. "whatsapp_agente". */
  feature: string;
  input?: number;
  output?: number;
  cacheRead?: number;
  cacheWrite?: number;
  /** Solo voz: segundos reservados (tope máximo de la sesión), no el tiempo real. */
  seconds?: number;
};

const entero = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

/** Convierte el `usage` de Anthropic (o el normalizado de LLMResponse) al formato del registro. */
export function usoAnthropic(usage: { input_tokens?: number | null; output_tokens?: number | null; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } | null | undefined) {
  return {
    input: entero(usage?.input_tokens),
    output: entero(usage?.output_tokens),
    cacheRead: entero(usage?.cache_read_input_tokens),
    cacheWrite: entero(usage?.cache_creation_input_tokens),
  };
}

export function registrarConsumo(registro: RegistroConsumo): void {
  void (async () => {
    try {
      const supabase = createServiceClient();
      if (!supabase) return;
      await supabase.from("ai_usage_log").insert({
        provider: registro.provider,
        model: registro.model.slice(0, 80),
        feature: registro.feature.slice(0, 48),
        input_tokens: entero(registro.input),
        output_tokens: entero(registro.output),
        cache_read_tokens: entero(registro.cacheRead),
        cache_write_tokens: entero(registro.cacheWrite),
        seconds: registro.seconds === undefined ? null : entero(registro.seconds),
      });
    } catch {
      // Sin consola a propósito.
    }
  })();
}
