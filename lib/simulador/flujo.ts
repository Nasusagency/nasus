import "server-only";

/** Respuesta en renglones JSON que van saliendo en vivo. Si la persona se va, `cortar` detiene las llamadas a la IA. */
export function flujo(cortarPeticion: AbortSignal, correr: (emitir: (x: unknown) => void, cortar: AbortSignal) => Promise<void>): Response {
  const control = new AbortController();
  cortarPeticion.addEventListener("abort", () => control.abort());
  const enc = new TextEncoder();
  const cuerpo = new ReadableStream<Uint8Array>({
    async start(c) {
      const emitir = (x: unknown) => { if (!control.signal.aborted) try { c.enqueue(enc.encode(`${JSON.stringify(x)}\n`)); } catch { control.abort(); } };
      try { await correr(emitir, control.signal); }
      catch (err) { console.error("[simulador]", err instanceof Error ? err.message.slice(0, 40) : "error"); emitir({ t: "error", mensaje: "No se pudo terminar. Intenta otra vez en un momento." }); }
      try { c.close(); } catch { /* ya se cerró */ }
    },
    cancel() { control.abort(); },
  });
  return new Response(cuerpo, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
}

export const MENSAJE_ERROR: Record<"no_valida" | "ia" | "cortada", string> = {
  no_valida: "Cuéntame qué vendes o quieres vender: un producto, un servicio o una idea de negocio.",
  ia: "El simulador está muy ocupado. Intenta otra vez en un minuto.",
  cortada: "Se cortó la simulación.",
};

export function mismoOrigen(req: Request): boolean {
  const origen = req.headers.get("origin");
  try { return !!origen && new URL(origen).host === new URL(req.url).host; } catch { return false; }
}
export const esSemilla = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9]{8,24}$/.test(v);
