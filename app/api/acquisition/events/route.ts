import { NextResponse, after } from "next/server";
import { enviarEventoTikTok, sanearDatosTikTok } from "@/lib/tiktok/events-api";
import { recordAcquisitionEvent, type AcquisitionEventInput } from "@/lib/acquisition/server";
import { normalizeSource } from "@/lib/acquisition/attribution";
import { origenDe, rutaPrivada } from "@/lib/audiencia/core";
import { classifyVisitor } from "@/lib/guia/classify";
import { hashIp } from "@/lib/guia/log";

const EVENTS = new Set(["page_view", "whatsapp_click", "assistant_demo_click", "asistente_paso", "lectura", "noticiero_click"]);
/** Solo miden audiencia: no cuentan robots, páginas privadas ni a quien tiene sesión de admin. */
const AUDIENCIA = new Set(["page_view", "lectura", "noticiero_click", "asistente_paso"]);
const clean = (value: unknown, max = 160) => typeof value === "string" ? value.trim().slice(0, max) || null : null;

// Solo lo manda el sitio (AcquisitionTracker, mismo origen). Un POST desde otra página o un script con
// otro Origin no cuenta: inflaría el funnel y mandaría «Contact» falsos a TikTok.
function origenPropio(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site";
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}

// Tope por IP en memoria a propósito: no llama a la IA ni cobra, y una consulta extra por cada visita costaría más de lo que cuida.
const POR_IP_MIN = 60;
const ips = new Map<string, { n: number; hasta: number }>();
function permitir(ip: string): boolean {
  const ahora = Date.now();
  const e = ips.get(ip);
  if (!e || ahora >= e.hasta) { ips.set(ip, { n: 1, hasta: ahora + 60_000 }); }
  else if (++e.n > POR_IP_MIN) return false;
  if (ips.size > 5000) for (const [k, v] of ips) if (ahora >= v.hasta) ips.delete(k);
  return true;
}

export async function POST(request: Request) {
  if (!origenPropio(request)) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "desconocida";
  if (!permitir(ip)) return NextResponse.json({ error: "limite" }, { status: 429 });
  const userAgent = request.headers.get("user-agent");
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (!EVENTS.has(String(body.eventType)) || !clean(body.sessionId, 80) || !clean(body.landingPath, 300)) {
    return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  }
  if (AUDIENCIA.has(String(body.eventType)) && (rutaPrivada(clean(body.landingPath, 300)!) || classifyVisitor(userAgent).tipo !== "navegador" || /(?:^|;\s*)nasus_admin=/.test(request.headers.get("cookie") ?? ""))) {
    return NextResponse.json({ attributionId: null, stored: false }, { status: 202 });
  }
  let metadata: Record<string, string> = body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
    ? Object.fromEntries(Object.entries(body.metadata as Record<string, unknown>).slice(0, 10).flatMap(([k, v]) => {
        const value = clean(v, 100); return value ? [[k.slice(0, 40), value]] : [];
      }))
    : {};
  if (body.eventType === "lectura" || body.eventType === "noticiero_click") {
    // Lo que se guarda lo decide el servidor: nivel, por dónde entró y un HMAC de IP + día (nunca la IP).
    const visitante = await hashIp(ip === "desconocida" ? null : ip);
    metadata = {
      ...(body.eventType === "lectura" ? { nivel: metadata.nivel === "termino" ? "termino" : "entro" } : {}),
      origen: origenDe({ de: metadata.de, host: metadata.host, utm: metadata.utm, anuncio: metadata.anuncio === "1" }).slice(0, 80),
      ...(visitante ? { visitante } : {}),
    };
  }
  const result = await recordAcquisitionEvent({
    eventType: body.eventType as AcquisitionEventInput["eventType"], sessionId: clean(body.sessionId, 80)!,
    source: normalizeSource(clean(body.source), clean(body.referrer, 500)), medium: clean(body.medium), campaign: clean(body.campaign),
    content: clean(body.content), term: clean(body.term), landingPath: clean(body.landingPath, 300)!,
    referrer: clean(body.referrer, 500), metadata,
  });
  // Clic comercial a WhatsApp → «Contact» también por la Events API de TikTok (si está configurada).
  const tt = body.eventType === "whatsapp_click" && metadata.destination_type === "comercial" ? sanearDatosTikTok(body.tt) : null;
  if (tt) {
    const url = new URL(clean(body.landingPath, 300)!, request.url).toString();
    after(() => enviarEventoTikTok({ event: "Contact", datos: tt, url, userAgent, contentName: metadata.cta_location }));
  }
  return NextResponse.json(result, { status: result.stored ? 201 : 202 });
}
