/**
 * Pixel de TikTok.
 *
 * El ID es público (va en el navegador) y se configura en Vercel con
 * NEXT_PUBLIC_TIKTOK_PIXEL_ID. Sin esa variable, el pixel no se carga y trackTikTok no hace nada.
 *
 * Privacidad: igual que Meta, solo eventos estándar sin datos personales (sin «advanced
 * matching»: ni correo, ni teléfono, ni nombre).
 */

const raw = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim() ?? "";

/** Solo letras mayúsculas y dígitos (formato de TikTok): evita inyectar otra cosa en el script del layout. */
export const TIKTOK_PIXEL_ID = /^[A-Z0-9]{10,30}$/.test(raw) ? raw : null;

export type TikTokStandardEvent = "Contact" | "SubmitForm" | "CompleteRegistration";

type Ttq = { track: (event: TikTokStandardEvent, params?: Record<string, string>, options?: { event_id: string }) => void };

/**
 * `eventId` es el mismo que se manda al servidor (Events API): TikTok cuenta el evento una sola vez
 * aunque llegue por los dos lados.
 */
export function trackTikTok(event: TikTokStandardEvent, params?: Record<string, string>, eventId?: string): void {
  if (typeof window === "undefined") return;
  const ttq = (window as typeof window & { ttq?: Ttq }).ttq;
  if (!ttq || typeof ttq.track !== "function") return;
  try {
    ttq.track(event, params, eventId ? { event_id: eventId } : undefined);
  } catch {
    // Un fallo del pixel nunca debe romper la navegación ni el formulario.
  }
}

const TTCLID_KEY = "nasus_ttclid_v1";
const TTCLID_DIAS = 7;

/** Guarda el `ttclid` del anuncio (viene en la URL) para ligar la conversión aunque pase después. */
export function guardarClicTikTok(params: URLSearchParams): void {
  const v = params.get("ttclid");
  if (!v || !/^[\w.-]{8,200}$/.test(v)) return;
  try { localStorage.setItem(TTCLID_KEY, JSON.stringify({ v, t: Date.now() })); } catch { /* sin almacenamiento */ }
}

/**
 * Identificadores del clic para la Events API: el `ttclid` del anuncio y la cookie `_ttp` del pixel.
 * No son datos personales (no hay correo, teléfono ni nombre) y solo existen si la persona llegó de TikTok o el pixel cargó.
 */
export function datosTikTok(): { eventId: string; ttclid?: string; ttp?: string } {
  const out: { eventId: string; ttclid?: string; ttp?: string } = { eventId: crypto.randomUUID() };
  try {
    const raw = JSON.parse(localStorage.getItem(TTCLID_KEY) ?? "null") as { v?: string; t?: number } | null;
    if (raw?.v && raw.t && Date.now() - raw.t < TTCLID_DIAS * 86_400_000) out.ttclid = raw.v;
  } catch { /* sin almacenamiento */ }
  const ttp = document.cookie.match(/(?:^|;\s*)_ttp=([^;]{1,100})/)?.[1];
  if (ttp) out.ttp = decodeURIComponent(ttp);
  return out;
}

/** Código base oficial de TikTok, con la primera página vista. */
export function tiktokPixelSnippet(pixelId: string): string {
  return `!function (w, d, t) {
w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=document.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=document.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
ttq.load('${pixelId}');
ttq.page();
}(window, document, 'ttq');`;
}
