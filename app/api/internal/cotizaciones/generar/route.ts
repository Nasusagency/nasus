import { after, NextRequest, NextResponse } from "next/server";
import { verificarTokenGeneracion } from "@/lib/cotizaciones/disparo";
import { generarContenido } from "@/lib/cotizaciones/store";

// Redacción de cotizaciones pedidas desde WhatsApp (ver lib/cotizaciones/disparo.ts).
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!verificarTokenGeneracion(id, req.headers.get("x-cotizacion-token") ?? "")) {
    return new NextResponse(null, { status: 404 });
  }
  after(() => generarContenido(id));
  return NextResponse.json({ ok: true }, { status: 202 });
}
