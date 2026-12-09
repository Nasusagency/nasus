import "server-only";
import { after } from "next/server";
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
  /** Id (uuid) del cliente de Nasus Assistant al que se le atribuye el gasto. Sin datos personales. */
  cliente?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

async function insertar(registro: RegistroConsumo): Promise<void> {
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
      // Solo si hay cliente: antes de la migración 0039 la columna no existe y el resto no debe fallar.
      ...(registro.cliente && UUID.test(registro.cliente) ? { cliente: registro.cliente } : {}),
    });
  } catch {
    // Sin consola a propósito.
  }
}

/**
 * No bloquea la respuesta, pero tampoco se pierde: una promesa suelta muere cuando Vercel congela
 * la función al responder (por eso la tabla quedó vacía). Con after() la plataforma espera a que
 * termine. Fuera de una petición (scripts, pruebas) after() lanza y se deja correr sola.
 */
export function registrarConsumo(registro: RegistroConsumo): void {
  try {
    after(() => insertar(registro));
  } catch {
    void insertar(registro);
  }
}
