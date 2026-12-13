import { after, NextRequest, NextResponse } from "next/server";
import { prepararDesdeWhatsapp, verificarTokenAnuncio, type PedidoInterno } from "@/lib/asistente/anuncios-whatsapp";
import { descargarMedia } from "@/lib/asistente/media";

// «Anúnciala» por WhatsApp: baja la foto, escribe el texto y crea la campaña EN PAUSA (ver anuncios-whatsapp.ts).
// Sin un token válido responde 404.
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const p: PedidoInterno = {
    espacio: typeof b?.espacio === "string" ? b.espacio : "",
    miembro: typeof b?.miembro === "string" ? b.miembro : "",
    media: typeof b?.media === "string" ? b.media : "",
    ts: typeof b?.ts === "number" ? b.ts : 0,
    pie: typeof b?.pie === "string" ? b.pie : "",
  };
  if (!verificarTokenAnuncio(p, req.headers.get("x-anuncio-token") ?? "")) return new NextResponse(null, { status: 404 });
  after(() => prepararDesdeWhatsapp(p, descargarMedia).catch((err) => {
    console.error("[asistente/anuncios] proponer", err instanceof Error ? err.message.slice(0, 60) : "error");
  }));
  return NextResponse.json({ ok: true }, { status: 202 });
}
