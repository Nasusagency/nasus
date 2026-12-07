import { NextRequest, NextResponse } from "next/server";
import { createMercadoPagoProvider } from "@/lib/payments/mercadopago";
import { confirmPaymentFromProvider } from "@/lib/crm/payments";
import { procesarWebhookSuscripcion } from "@/lib/asistente/suscripcion";

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || url.searchParams.get("topic");
  const dataId = url.searchParams.get("data.id") || url.searchParams.get("id");
  await req.text().catch(() => "");
  if (!dataId || (type !== "payment" && type !== "subscription_preapproval")) return NextResponse.json({ ok: true, ignored: true });

  const provider = createMercadoPagoProvider();
  if (!provider.verifyWebhookSignature({ headers: req.headers, dataId })) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  if (type === "subscription_preapproval") {
    try {
      return NextResponse.json(await procesarWebhookSuscripcion(dataId));
    } catch (error) {
      console.error("[mercadopago/webhook:suscripcion]", error instanceof Error ? error.message : "unknown_error");
      return NextResponse.json({ error: "webhook_processing_failed" }, { status: 400 });
    }
  }

  try {
    const result = await confirmPaymentFromProvider({ providerPaymentId: dataId }, provider);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    console.error("[mercadopago/webhook]", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "webhook_processing_failed" }, { status: 400 });
  }
}
