import { after, NextRequest, NextResponse } from "next/server";
import { createMercadoPagoProvider } from "@/lib/payments/mercadopago";
import { confirmPaymentFromProvider } from "@/lib/crm/payments";
import { procesarWebhookSuscripcion } from "@/lib/asistente/suscripcion";
import { suscripcionDeCobroMp } from "@/lib/facturacion/cobros-proveedores";
import { alCobrar, alPagarCrm } from "@/lib/facturacion/motor";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || url.searchParams.get("topic");
  const dataId = url.searchParams.get("data.id") || url.searchParams.get("id");
  await req.text().catch(() => "");
  if (!dataId || (type !== "payment" && type !== "subscription_preapproval" && type !== "subscription_authorized_payment")) return NextResponse.json({ ok: true, ignored: true });

  const provider = createMercadoPagoProvider();
  if (!provider.verifyWebhookSignature({ headers: req.headers, dataId })) return NextResponse.json({ error: "invalid_signature" }, { status: 401 });

  // Cobro mensual de una membresía: se anota (y se factura) en segundo plano. Si algo falla, lo recoge la revisión diaria.
  if (type === "subscription_authorized_payment") {
    after(async () => {
      const sub = await suscripcionDeCobroMp(dataId).catch(() => null);
      if (sub) await alCobrar("mercadopago", sub);
    });
    return NextResponse.json({ ok: true });
  }

  if (type === "subscription_preapproval") {
    try {
      const r = await procesarWebhookSuscripcion(dataId);
      after(() => alCobrar("mercadopago", dataId));
      return NextResponse.json(r);
    } catch (error) {
      console.error("[mercadopago/webhook:suscripcion]", error instanceof Error ? error.message : "unknown_error");
      return NextResponse.json({ error: "webhook_processing_failed" }, { status: 400 });
    }
  }

  try {
    const result = await confirmPaymentFromProvider({ providerPaymentId: dataId }, provider);
    if (result.ok && !result.ignored) after(() => alPagarCrm());
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    console.error("[mercadopago/webhook]", error instanceof Error ? error.message : "unknown_error");
    return NextResponse.json({ error: "webhook_processing_failed" }, { status: 400 });
  }
}
