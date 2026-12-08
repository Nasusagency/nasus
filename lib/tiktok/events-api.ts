import "server-only";

/**
 * Events API de TikTok (lado servidor). Complementa al pixel: si el navegador bloquea el pixel,
 * el evento igual llega. Se deduplica con el mismo `event_id` que manda el navegador.
 *
 * Se activa con NEXT_PUBLIC_TIKTOK_PIXEL_ID + TIKTOK_EVENTS_ACCESS_TOKEN (SENSIBLE: solo en Vercel).
 * En producción el token quedó guardado como TIKTOK_APP_SECRET (dic-2026): se acepta ese nombre también.
 * Privacidad: solo `ttclid`, la cookie `_ttp` y el user agent. Nunca correo, teléfono, nombre ni IP.
 * Nunca lanza ni bloquea la respuesta; los errores registran solo un código.
 */

const API = "https://business-api.tiktok.com/open_api/v1.3/event/track/";

export type TikTokServerEvent = "Contact" | "CompleteRegistration";

export type DatosClicTikTok = { eventId: string; ttclid?: string; ttp?: string };

/** Valida lo que manda el navegador: solo formatos esperados, nada más. */
export function sanearDatosTikTok(v: unknown): DatosClicTikTok | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const ok = (x: unknown, re: RegExp) => (typeof x === "string" && re.test(x) ? x : undefined);
  const eventId = ok(o.eventId, /^[A-Za-z0-9-]{8,64}$/);
  if (!eventId) return null;
  const ttclid = ok(o.ttclid, /^[\w.-]{8,200}$/);
  const ttp = ok(o.ttp, /^[\w.\-|:]{4,100}$/);
  return { eventId, ...(ttclid ? { ttclid } : {}), ...(ttp ? { ttp } : {}) };
}

const tokenEventos = () => process.env.TIKTOK_EVENTS_ACCESS_TOKEN?.trim() || process.env.TIKTOK_APP_SECRET?.trim() || "";

export function eventsApiActiva(): boolean {
  return /^[A-Z0-9]{10,30}$/.test(process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim() ?? "") && !!tokenEventos();
}

export async function enviarEventoTikTok(input: { event: TikTokServerEvent; datos: DatosClicTikTok; url: string; userAgent?: string | null; contentName?: string }): Promise<void> {
  if (!eventsApiActiva()) return;
  const pixel = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID!.trim();
  const token = tokenEventos();
  const user: Record<string, string> = {};
  if (input.datos.ttclid) user.ttclid = input.datos.ttclid;
  if (input.datos.ttp) user.ttp = input.datos.ttp;
  if (input.userAgent) user.user_agent = input.userAgent.slice(0, 400);
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "content-type": "application/json", "Access-Token": token },
      signal: AbortSignal.timeout(3_000),
      body: JSON.stringify({
        event_source: "web",
        event_source_id: pixel,
        data: [{
          event: input.event,
          event_time: Math.floor(Date.now() / 1000),
          event_id: input.datos.eventId,
          user,
          page: { url: input.url.slice(0, 500) },
          ...(input.contentName ? { properties: { content_name: input.contentName.slice(0, 60) } } : {}),
        }],
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { code?: number };
    if (!res.ok || (typeof body.code === "number" && body.code !== 0)) console.error(`[tiktok/events] fallo status=${res.status} code=${body.code ?? "?"}`);
  } catch {
    console.error("[tiktok/events] sin_respuesta");
  }
}
