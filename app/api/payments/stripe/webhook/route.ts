import { NextRequest, NextResponse } from "next/server";
import { procesarEventoStripe, verificarFirmaStripe } from "@/lib/asistente/stripe";

export const maxDuration = 30;

/**
 * Webhook de Stripe para las suscripciones de Nasus Assistant. Firma `Stripe-Signature` con STRIPE_WEBHOOK_SECRET
 * (sin él, 401: falla cerrado); el estado real se consulta a la API (el cuerpo no decide nada).
 */
export async function POST(req: NextRequest) {
  const texto = await req.text().catch(() => "");
  if (!texto || texto.length > 200_000) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  if (!verificarFirmaStripe(texto, req.headers.get("stripe-signature"))) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  let evento: { type?: unknown; data?: { object?: { id?: unknown } } };
  try { evento = JSON.parse(texto); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  try {
    return NextResponse.json(await procesarEventoStripe(evento));
  } catch (error) {
    console.error("[stripe/webhook]", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "webhook_processing_failed" }, { status: 500 });
  }
}
