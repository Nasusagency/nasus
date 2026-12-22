import "server-only";
import { LIVE_IDLE_TIMEOUT_S, liveModels } from "./config";

const OPENAI_LIVE_URL = "https://api.openai.com/v1/live/sessions";

/**
 * Cambia la oferta WebRTC del navegador por la respuesta de GPT-Live con la llave del servidor. Quien llama ya reservó
 * presupuesto y lo devuelve si esto regresa null. En consola solo estado y códigos: el cuerpo puede traer la oferta.
 */
export async function abrirVoz(sdp: string, instrucciones: string, instruccionesBackend: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const { model, backendModel, voice } = liveModels();
  let res: Response;
  try {
    res = await fetch(OPENAI_LIVE_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        session: {
          model,
          instructions: instrucciones,
          audio: { output: { voice } },
          // Espera a que la persona hable y pasa a espera (más barata) si hay silencio.
          wake_policy: { type: "speech" },
          idle_timeout_s: LIVE_IDLE_TIMEOUT_S,
          delegation: { type: "responses", responses: { model: backendModel, instructions: instruccionesBackend } },
        },
        transport: { type: "webrtc", sdp },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (err) {
    console.error("[live] OpenAI fetch error:", err instanceof Error ? err.name : "error");
    return null;
  }
  const body = await res.json().catch(() => ({})) as { transport?: { sdp?: string }; error?: { code?: unknown; type?: unknown } };
  if (!res.ok) {
    console.error("[live] OpenAI status:", res.status, [body.error?.code, body.error?.type].filter((x) => typeof x === "string").join("/").slice(0, 80));
    return null;
  }
  if (!body.transport?.sdp) { console.error("[live] respuesta de OpenAI sin SDP"); return null; }
  return body.transport.sdp;
}
