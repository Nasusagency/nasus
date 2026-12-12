import "server-only";
/**
 * Publica en Threads con la API de Threads (graph.threads.net) y el token del perfil guardado en Vault (0064).
 * Igual que Instagram: contenedor → espera a que termine de procesar → `threads_publish`. El cron vuelve cada
 * 5 min. El token va en el encabezado, nunca en la URL. Errores: solo códigos (`threads_<code>`).
 * Los tokens duran 60 días: `renovarTokenThreads` los extiende (solo si tienen más de 24 h).
 */
import type { Destino, TipoMedio } from "./publicaciones";
import type { Paso } from "./publicar-meta";

const API = "https://graph.threads.net/v1.0";

async function threads(ruta: string, token: string, cuerpo?: Record<string, string>): Promise<Record<string, unknown>> {
  const r = await fetch(`${API}/${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(cuerpo ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: cuerpo ? new URLSearchParams(cuerpo).toString() : undefined,
    signal: AbortSignal.timeout(20_000), cache: "no-store",
  }).catch(() => null);
  if (!r) throw new Error("threads_red");
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (!r.ok || j.error) {
    const e = j.error as { code?: number } | undefined;
    throw new Error(`threads_${typeof e?.code === "number" ? e.code : r.status}`);
  }
  return j;
}

const id = (v: unknown) => typeof v === "string" && /^[0-9_]{1,80}$/.test(v) ? v : null;

async function permalink(mediaId: string, token: string): Promise<string | null> {
  const j = await threads(`${mediaId}?fields=permalink`, token).catch(() => null);
  const p = j?.permalink;
  return typeof p === "string" && /^https:\/\/(www\.)?threads\.(net|com)\//.test(p) ? p : null;
}

/** Un paso de publicación para un destino de Threads. `medio` = URL firmada (solo se usa al crear). */
export async function pasoThreads(d: Destino, token: string, tipo: TipoMedio, medio: string | null, texto: string): Promise<Paso> {
  if (!id(d.cuenta_id)) return { estado: "error", error: "cuenta" };
  try {
    let contenedor = d.contenedor ?? null;
    if (!contenedor) {
      if (!medio) return { estado: "error", error: "archivo" };
      const j = await threads(`${d.cuenta_id}/threads`, token, tipo === "imagen"
        ? { media_type: "IMAGE", image_url: medio, text: texto }
        : { media_type: "VIDEO", video_url: medio, text: texto });
      contenedor = id(j.id);
      if (!contenedor) return { estado: "error", error: "threads_sin_id" };
      // Threads pide esperar a que el servidor baje el archivo antes de publicar: siguiente corrida.
      return { estado: "procesando", contenedor };
    }
    const s = await threads(`${contenedor}?fields=status`, token);
    if (s.status === "ERROR" || s.status === "EXPIRED") return { estado: "error", error: "threads_proceso" };
    if (s.status !== "FINISHED") {
      if (d.desde && Date.now() - Date.parse(d.desde) > 45 * 60_000) return { estado: "error", error: "threads_tiempo" };
      return { estado: "procesando", contenedor };
    }
    const p = await threads(`${d.cuenta_id}/threads_publish`, token, { creation_id: contenedor });
    const media = id(p.id);
    return media ? { estado: "publicada", ref: media, url: await permalink(media, token) } : { estado: "error", error: "threads_sin_id" };
  } catch (err) {
    return { estado: "error", error: err instanceof Error ? err.message.slice(0, 60) : "fallo" };
  }
}

/** Extiende un token de Threads otros 60 días. null si Threads no lo acepta. */
export async function renovarTokenThreads(token: string): Promise<{ access: string; expira: string } | null> {
  // Como lo documenta Threads (token en la URL); esta petición no se registra en ningún lado.
  try {
    const r = await fetch(`https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${encodeURIComponent(token)}`, {
      signal: AbortSignal.timeout(10_000), cache: "no-store",
    });
    const j = await r.json().catch(() => ({})) as { access_token?: unknown; expires_in?: unknown };
    if (!r.ok || typeof j.access_token !== "string" || typeof j.expires_in !== "number") return null;
    return { access: j.access_token, expira: new Date(Date.now() + j.expires_in * 1000).toISOString() };
  } catch {
    return null;
  }
}
