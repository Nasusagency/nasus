import { after, NextRequest, NextResponse } from "next/server";
import { alCobrar } from "@/lib/facturacion/motor";
import { procesarEventoPaypal, verificarWebhookPaypal } from "@/lib/asistente/paypal";

export const maxDuration = 60;

/**
 * Webhook de PayPal para las suscripciones de Nasus Assistant. La firma se comprueba con PayPal; el estado real
 * se consulta a la API (el cuerpo no decide nada). Responde en nasus.lat y nasus.mx (/api no se redirige).
 */
export async function POST(req: NextRequest) {
  const texto = await req.text().catch(() => "");
  if (!texto || texto.length > 100_000) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  let evento: { event_type?: unknown; resource?: { id?: unknown; billing_agreement_id?: unknown } };
  try { evento = JSON.parse(texto); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  try {
    if (!(await verificarWebhookPaypal(req.headers, evento))) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
    const r = await procesarEventoPaypal(evento);
    // Un cobro (PAYMENT.SALE.*) trae la suscripción en billing_agreement_id; los de suscripción, en id. Se consulta a PayPal.
    const tipo = String(evento.event_type ?? "");
    const sub = tipo.startsWith("PAYMENT.SALE.") ? evento.resource?.billing_agreement_id : r.ignorado ? null : evento.resource?.id;
    if (typeof sub === "string" && /^[A-Za-z0-9_-]{5,64}$/.test(sub)) after(() => alCobrar("paypal", sub));
    return NextResponse.json(r);
  } catch (error) {
    console.error("[paypal/webhook]", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "webhook_processing_failed" }, { status: 400 });
  }
}
