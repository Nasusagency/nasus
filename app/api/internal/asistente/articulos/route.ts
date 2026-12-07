import { after, NextRequest, NextResponse } from "next/server";
import { verificarTokenArticulo } from "@/lib/asistente/articulos-token";
import { redactarArticulo } from "@/lib/asistente/articulos-store";

// Redacción de artículos pedidos por WhatsApp (ver lib/asistente/articulos-store.ts). Sin token: 404.
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!verificarTokenArticulo("generar", id, req.headers.get("x-articulo-token") ?? "")) {
    return new NextResponse(null, { status: 404 });
  }
  after(() => redactarArticulo(id));
  return NextResponse.json({ ok: true }, { status: 202 });
}
