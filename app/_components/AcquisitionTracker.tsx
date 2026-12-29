"use client";

import { useEffect, useRef } from "react";
import { trackMeta } from "@/lib/meta/pixel";
import { datosTikTok, guardarClicTikTok, trackTikTok } from "@/lib/tiktok/pixel";
import { usePathname, useSearchParams } from "next/navigation";
import { captureFirstTouch } from "@/lib/acquisition/attribution";
import { completeTrackedWhatsAppClick } from "@/lib/acquisition/whatsapp-click";
import { rutaPrivada, slugDe } from "@/lib/audiencia/core";

const STORAGE_KEY = "nasus_first_touch_v1";
const SESSION_KEY = "nasus_session_v1";
/** Este navegador es del equipo (abrió el panel alguna vez): sus visitas no cuentan, aunque cierre sesión. */
const EQUIPO_KEY = "nasus_equipo";
const ENTRADA_KEY = "nasus_entrada_v1";
const LECTURAS_KEY = "nasus_lecturas_v1";
const UTM_KEYS = ["source", "medium", "campaign", "content", "term"] as const;

type Touch = Partial<Record<(typeof UTM_KEYS)[number], string>> & { referrer?: string };

function sessionId(): string {
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) { id = crypto.randomUUID(); sessionStorage.setItem(SESSION_KEY, id); }
  return id;
}

function firstTouch(params: URLSearchParams): Touch {
  let saved: Touch = {};
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}"); } catch { /* datos locales inválidos */ }
  if (Object.keys(saved).length === 0) {
    saved = captureFirstTouch(null, params, document.referrer || null) as Touch;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  }
  return saved;
}

/** Primer contacto (UTMs) + página de entrada, para adjuntarlo al formulario de contacto. */
export function currentAttribution() {
  const touch = firstTouch(new URLSearchParams(location.search));
  return { ...touch, landingPath: location.pathname };
}

async function track(eventType: string, metadata: Record<string, string> = {}, tt?: ReturnType<typeof datosTikTok>) {
  const touch = firstTouch(new URLSearchParams(location.search));
  const response = await fetch("/api/acquisition/events", {
    method: "POST", headers: { "content-type": "application/json" }, keepalive: true,
    body: JSON.stringify({ eventType, sessionId: sessionId(), ...touch, landingPath: location.pathname, referrer: document.referrer || null, metadata, ...(tt ? { tt } : {}) }),
  });
  return response.json() as Promise<{ attributionId: string | null }>;
}

const esEquipo = (): boolean => { try { return localStorage.getItem(EQUIPO_KEY) === "1"; } catch { return false; } };

/** Por dónde entró esta visita (no la primera de su vida): se guarda en la pestaña y vale para todas sus páginas. */
function entrada(): Record<string, string> {
  try {
    const guardada = sessionStorage.getItem(ENTRADA_KEY);
    const p = new URLSearchParams(location.search), de = p.get("de") ?? "";
    if (guardada && !de) return JSON.parse(guardada) as Record<string, string>;
    let host = ""; try { host = new URL(document.referrer).hostname; } catch { /* sin referrer */ }
    const datos: Record<string, string> = {
      de, host, utm: p.get("utm_source") ?? (p.has("gclid") ? "google" : ""),
      anuncio: p.has("gclid") || /cpc|paid|ads/i.test(p.get("utm_medium") ?? "") ? "1" : "",
    };
    sessionStorage.setItem(ENTRADA_KEY, JSON.stringify(datos));
    return datos;
  } catch { return {}; }
}

/** «Recíbela por WhatsApp» en un artículo. No es un contacto comercial: no dispara conversiones de anuncios. */
export function trackNoticiero() {
  try { if (!esEquipo()) void track("noticiero_click", entrada()).catch(() => {}); } catch { /* sin almacenamiento */ }
}

const SEGUNDOS_ENTRO = 4, SEGUNDOS_TERMINO = 25;
/**
 * Confirma que hay una persona: la página estuvo visible unos segundos y alguien movió, tocó, tecleó o bajó.
 * En un artículo avisa otra vez si llegó al final. Una vez por página y pestaña. Devuelve cómo dejar de escuchar.
 */
function medirLectura(ruta: string): () => void {
  if (navigator.webdriver || esEquipo()) return () => {};
  let segundos = 0, señal = false;
  const mandar = (nivel: "entro" | "termino") => {
    try {
      const hechas = new Set((sessionStorage.getItem(LECTURAS_KEY) ?? "").split("|")), clave = `${ruta}#${nivel}`;
      if (hechas.has(clave)) return;
      sessionStorage.setItem(LECTURAS_KEY, [...hechas, clave].slice(-80).join("|"));
      void track("lectura", { nivel, ...entrada() }).catch(() => {});
    } catch { /* sin almacenamiento no se mide */ }
  };
  const alMover = (e: Event) => { if (e.isTrusted) señal = true; };
  const eventos = ["pointermove", "pointerdown", "touchstart", "keydown", "wheel"] as const;
  eventos.forEach((t) => window.addEventListener(t, alMover, { passive: true }));
  let entro = false;
  const reloj = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    segundos++;
    if (!entro && señal && segundos >= SEGUNDOS_ENTRO) { entro = true; mandar("entro"); if (!slugDe(ruta)) parar(); }
    const texto = entro && segundos >= SEGUNDOS_TERMINO ? document.querySelector(".blog-texto") : null;
    if (texto && texto.getBoundingClientRect().bottom <= window.innerHeight + 80) { mandar("termino"); parar(); }
  }, 1000);
  function parar() { clearInterval(reloj); eventos.forEach((t) => window.removeEventListener(t, alMover)); }
  return parar;
}

/** Pasos dentro de /asistente (sin datos personales): giro, demo, registro, pago. Los del equipo no cuentan. Nunca lanza. */
export function trackAsistentePaso(paso: string, extra: Record<string, string> = {}) {
  try { if (!esEquipo()) void track("asistente_paso", { paso, ...extra }).catch(() => {}); } catch { /* sin almacenamiento */ }
}

export async function openTrackedWhatsApp(url: string, destinationType: "comercial" | "demo", ctaLocation: string, ctaText?: string) {
  // Meta: un clic comercial a WhatsApp cuenta como "Contact" (sin datos personales).
  // Mismo event_id en navegador y servidor (Events API): TikTok lo cuenta una vez.
  const tt = destinationType === "comercial" ? datosTikTok() : undefined;
  if (destinationType === "comercial") {
    trackMeta("Contact", { content_name: ctaLocation.slice(0, 60) });
    trackTikTok("Contact", { content_name: ctaLocation.slice(0, 60) }, tt?.eventId);
  }
  const pending = window.open("about:blank", "_blank");
  await completeTrackedWhatsAppClick(url, destinationType, {
    trackInternal: () => track("whatsapp_click", {
      destination_type: destinationType,
      cta_location: ctaLocation,
      ...(ctaText ? { cta_text: ctaText.slice(0, 100) } : {}),
    }, tt),
    navigate: target => { if (pending) pending.location.href = target; else window.location.href = target; },
  }, ctaLocation);
}

export default function AcquisitionTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // El código base del pixel ya manda el primer PageView; aquí solo las navegaciones siguientes.
  const firstView = useRef(true);
  useEffect(() => {
    guardarClicTikTok(new URLSearchParams(location.search));
    const privada = rutaPrivada(pathname);
    if (pathname.startsWith("/admin") && pathname !== "/admin/login") { try { localStorage.setItem(EQUIPO_KEY, "1"); } catch { /* sin almacenamiento */ } }
    if (!privada && !esEquipo()) { entrada(); void track("page_view").catch(() => {}); }
    const parar = privada ? undefined : medirLectura(pathname);
    if (firstView.current) firstView.current = false;
    else {
      trackMeta("PageView");
      (window as typeof window & { ttq?: { page?: () => void } }).ttq?.page?.();
    }
    return parar;
  }, [pathname, searchParams]);
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href*="wa.me/"]');
      if (!anchor || event.defaultPrevented) return;
      event.preventDefault();
      // Solo los enlaces marcados como demo ("probar el asistente") no son comerciales.
      const demo = anchor.dataset.wa === "demo";
      void openTrackedWhatsApp(
        anchor.href,
        demo ? "demo" : "comercial",
        anchor.dataset.ctaLocation || "link",
        anchor.textContent?.trim() || undefined,
      );
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
