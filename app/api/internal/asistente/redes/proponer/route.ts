import { after, NextRequest, NextResponse } from "next/server";
import { verificarTokenPropuesta } from "@/lib/asistente/publicaciones-disparo";
import { completarDesdeWhatsapp } from "@/lib/asistente/publicaciones-store";
import { descargarMedia } from "@/lib/asistente/media";

// Publicar por WhatsApp: baja el archivo, lo guarda y manda la propuesta (ver publicaciones-disparo.ts).
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { id?: unknown; media?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const media = typeof body?.media === "string" ? body.media : "";
  if (!verificarTokenPropuesta(id, media, req.headers.get("x-propuesta-token") ?? "")) {
    return new NextResponse(null, { status: 404 });
  }
  after(() => completarDesdeWhatsapp(id, media, descargarMedia).catch((err) => {
    console.error("[asistente/redes] proponer", err instanceof Error ? err.message : "error");
  }));
  return NextResponse.json({ ok: true }, { status: 202 });
}
