import { NextRequest, NextResponse } from "next/server";
import { firmaValida, procesarAvisoMp } from "@/lib/asistente/cobros-mp-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Aviso de Mercado Pago de un cobro de caja. La URL lleva el id del cobro firmado con HMAC (sin firma, 404);
 * del aviso solo se toma el id del pago y se consulta a Mercado Pago con el token del negocio.
 */
export async function POST(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const cobroId = q.get("c") ?? "";
  if (!firmaValida(cobroId, q.get("t"))) return new NextResponse(null, { status: 404 });
  const cuerpo = await req.json().catch(() => null) as { type?: string; topic?: string; data?: { id?: unknown } } | null;
  const tipo = q.get("type") ?? q.get("topic") ?? cuerpo?.type ?? cuerpo?.topic;
  const pagoId = String(q.get("data.id") ?? q.get("id") ?? cuerpo?.data?.id ?? "");
  if (tipo !== "payment" || !/^[0-9]{1,20}$/.test(pagoId)) return NextResponse.json({ ok: true, ignorado: true });
  try {
    await procesarAvisoMp(cobroId, pagoId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[asistente/mp/aviso]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
