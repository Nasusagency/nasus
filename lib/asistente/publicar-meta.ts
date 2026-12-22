import "server-only";
/**
 * Publica en Facebook (páginas) e Instagram (cuentas profesionales) con la Graph API y el token de la página
 * guardado en Vault (0064). El medio va por una URL firmada temporal del bucket privado.
 * Instagram: se crea un contenedor, se espera a que termine de procesar y se publica (los videos tardan:
 * el cron vuelve cada 5 min). Errores: solo códigos (`meta_<code>`), nunca el mensaje ni el token.
 */
import type { Destino, TipoMedio } from "./publicaciones";

const GRAPH = () => `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;

export type Paso = { estado: "publicada"; ref: string; url: string | null } | { estado: "procesando"; contenedor: string; /** Ya puede seguir en la misma corrida. */ seguir?: boolean } | { estado: "error"; error: string };

async function graph(ruta: string, token: string, cuerpo?: Record<string, string>): Promise<Record<string, unknown>> {
  const url = `${GRAPH()}/${ruta}`;
  // El token va en el encabezado (nunca en la URL, que acaba en trazas de proxies).
  const r = await fetch(url, {
    method: cuerpo ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(cuerpo ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: cuerpo ? new URLSearchParams(cuerpo).toString() : undefined,
    signal: AbortSignal.timeout(20_000), cache: "no-store",
  }).catch(() => null);
  if (!r) throw new Error("meta_red");
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  if (!r.ok || j.error) {
    const e = j.error as { code?: number } | undefined;
    throw new Error(`meta_${typeof e?.code === "number" ? e.code : r.status}`);
  }
  return j;
}

const id = (v: unknown) => typeof v === "string" && /^[0-9_]{1,80}$/.test(v) ? v : null;

async function permalinkIg(mediaId: string, token: string): Promise<string | null> {
  const j = await graph(`${mediaId}?fields=permalink`, token).catch(() => null);
  const p = j?.permalink;
  return typeof p === "string" && p.startsWith("https://www.instagram.com/") ? p : null;
}

/** Un paso de publicación para un destino. `medio` = URL firmada (solo se usa al crear). */
export async function pasoMeta(d: Destino, token: string, tipo: TipoMedio, medio: string | null, texto: string): Promise<Paso> {
  if (!id(d.cuenta_id)) return { estado: "error", error: "cuenta" };
  try {
    if (d.red === "facebook") {
      if (!medio) return { estado: "error", error: "archivo" };
      if (tipo === "imagen") {
        const j = await graph(`${d.cuenta_id}/photos`, token, { url: medio, caption: texto, published: "true" });
        const post = id(j.post_id) ?? id(j.id);
        return post ? { estado: "publicada", ref: post, url: `https://www.facebook.com/${post}` } : { estado: "error", error: "meta_sin_id" };
      }
      const j = await graph(`${d.cuenta_id}/videos`, token, { file_url: medio, description: texto });
      const v = id(j.id);
      return v ? { estado: "publicada", ref: v, url: `https://www.facebook.com/${d.cuenta_id}/videos/${v}` } : { estado: "error", error: "meta_sin_id" };
    }
    if (d.red === "instagram") {
      let contenedor = d.contenedor ?? null;
      if (!contenedor) {
        if (!medio) return { estado: "error", error: "archivo" };
        const j = await graph(`${d.cuenta_id}/media`, token, tipo === "imagen"
          ? { image_url: medio, caption: texto }
          : { media_type: "REELS", video_url: medio, caption: texto, share_to_feed: "true" });
        contenedor = id(j.id);
        if (!contenedor) return { estado: "error", error: "meta_sin_id" };
      }
      const s = await graph(`${contenedor}?fields=status_code`, token);
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") return { estado: "error", error: "ig_proceso" };
      if (s.status_code !== "FINISHED") {
        if (d.desde && Date.now() - Date.parse(d.desde) > 45 * 60_000) return { estado: "error", error: "ig_tiempo" };
        return { estado: "procesando", contenedor };
      }
      const p = await graph(`${d.cuenta_id}/media_publish`, token, { creation_id: contenedor });
      const media = id(p.id);
      return media ? { estado: "publicada", ref: media, url: await permalinkIg(media, token) } : { estado: "error", error: "meta_sin_id" };
    }
    return { estado: "error", error: "red_no_soportada" };
  } catch (err) {
    return { estado: "error", error: err instanceof Error ? err.message.slice(0, 60) : "fallo" };
  }
}
