import "server-only";
import { textoTranscripcion, type EventoLlamada } from "./llamadas-core";

/** Baja de Meta la transcripción de una llamada, con el token del número que la hizo. Errores solo con código. */
export async function descargarTranscripcion(ev: Extract<EventoLlamada, { tipo: "transcripcion" }>, token: string | undefined, negocio?: string): Promise<string | null> {
  if (!token) return null;
  const auth = { authorization: `Bearer ${token}` };
  const bajar = async (url: string) => {
    const res = await fetch(url, { headers: auth, signal: AbortSignal.timeout(20_000) });
    return res.ok ? await res.json().catch(() => null) : null;
  };
  const deMeta = (url: string | null | undefined) => (url && /^https:\/\/[a-z0-9.-]+\.(fbsbx|facebook|whatsapp)\.(com|net)\//i.test(url) ? url : null);
  try {
    const directa = deMeta(ev.url);
    let doc = directa ? await bajar(directa) : null;
    if (!doc && ev.documentoId) {
      const meta = await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/${encodeURIComponent(ev.documentoId)}`, { headers: auth, signal: AbortSignal.timeout(15_000) });
      const url = meta.ok ? deMeta(((await meta.json().catch(() => ({}))) as { url?: string }).url) : null;
      if (url) doc = await bajar(url);
    }
    if (!doc) { console.error("[llamadas] transcripcion_descarga_fallo"); return null; }
    return textoTranscripcion(doc, negocio).slice(0, 150_000);
  } catch {
    console.error("[llamadas] transcripcion_descarga_red");
    return null;
  }
}
