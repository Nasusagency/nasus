import { NextRequest, NextResponse } from "next/server";

import { hashIp, releaseLiveReservation, reserveLiveSession } from "@/lib/live/budget";
import { registrarConsumo } from "@/lib/consumo/log";
import {
  LIVE_BACKEND_INSTRUCTIONS,
  LIVE_LANGS,
  liveInstructions,
  liveLimits,
  liveModels,
} from "@/lib/live/config";
import { abrirVoz } from "@/lib/live/sesion";

// Node runtime (no edge): usa node:crypto para el hash de la IP.
export const maxDuration = 30;

const MAX_BODY_BYTES = 32_000;

/**
 * Respuestas con `fallback: true` le dicen al cliente que use el asistente
 * anterior (texto, sin voz en vivo). Cualquier problema —sin llave, sin
 * presupuesto, error de OpenAI— termina ahí en vez de romper el botón.
 */
function fail(status: number, error: string, reason: string) {
  return NextResponse.json({ error, reason, fallback: true }, { status });
}

/**
 * Abre una sesión de voz con GPT-Live. El navegador manda su oferta WebRTC (SDP)
 * y este endpoint la intercambia con OpenAI usando la llave del servidor, que
 * nunca llega al cliente. Antes de llamar a OpenAI se reserva presupuesto.
 */
export async function POST(req: NextRequest) {
  // Mismo origen: bloquea que otros sitios o scripts usen este endpoint.
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && !!host && new URL(origin).host === host;
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) return fail(403, "Origen no permitido.", "origin");

  if (!process.env.OPENAI_API_KEY) return fail(503, "La voz en vivo no está disponible.", "not_configured");

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return fail(413, "Solicitud demasiado grande.", "too_large");

  let sdp: string;
  let lang = "auto";
  try {
    const body = JSON.parse(raw) as { sdp?: unknown; lang?: unknown };
    sdp = typeof body.sdp === "string" ? body.sdp : "";
    // Solo idiomas de la lista: el valor llega del navegador y entra al prompt.
    if (typeof body.lang === "string" && body.lang in LIVE_LANGS) lang = body.lang;
  } catch {
    return fail(400, "Solicitud inválida.", "bad_request");
  }
  if (!sdp.startsWith("v=0")) return fail(400, "Solicitud inválida.", "bad_request");

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";

  const reservation = await reserveLiveSession(hashIp(ip));
  if (!reservation.ok) {
    if (reservation.reason === "ip") {
      return fail(429, "Ya usaste el asistente de voz varias veces hoy. Escríbenos por WhatsApp.", "ip");
    }
    if (reservation.reason === "day" || reservation.reason === "month") {
      return fail(
        429,
        "El asistente de voz tiene mucha demanda ahora. Escríbenos por WhatsApp.",
        reservation.reason,
      );
    }
    return fail(503, "La voz en vivo no está disponible.", "unavailable");
  }

  const answer = await abrirVoz(sdp, liveInstructions(lang), LIVE_BACKEND_INSTRUCTIONS);
  if (!answer) {
    await releaseLiveReservation(reservation.id);
    return fail(502, "No pude conectar la voz en vivo.", "upstream");
  }

  // Voz: OpenAI cobra por tiempo, no por tokens. Se registra la sesión con los segundos RESERVADOS (tope máximo);
  // el costo real hay que traerlo de la API de costos de OpenAI (ver /admin/consumo).
  registrarConsumo({ provider: "openai", model: liveModels().model, feature: "voz_gpt_live", seconds: liveLimits().sessionSeconds });

  return NextResponse.json(
    { sdp: answer, maxSeconds: liveLimits().sessionSeconds },
    { status: 201 },
  );
}
