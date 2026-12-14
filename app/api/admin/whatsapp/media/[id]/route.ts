import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { createServiceClient } from "@/lib/supabase/service";
import { descargarMedia } from "@/lib/asistente/media";

export const maxDuration = 30;

const MAX = 16 * 1024 * 1024;
// Solo se sirven fotos y audios; lo demás (documentos, etc.) no se abre desde el navegador.
const PERMITIDO = /^(image\/(jpeg|png|webp|gif)|audio\/(ogg|opus|mpeg|mp4|aac|amr|webm|x-m4a|m4a))$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Foto o nota de voz de un mensaje del inbox. Solo sesión de admin. Se busca el mensaje por su id
 * (nunca se acepta un media_id de la URL) y se baja de Meta al momento, sin guardarlo.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const supabase = createServiceClient();
  if (!supabase) return new NextResponse(null, { status: 503 });
  const { data } = await supabase.from("whatsapp_mensajes").select("media_id, media_mime").eq("id", id).maybeSingle();
  if (!data?.media_id) return new NextResponse(null, { status: 404 });
  const archivo = await descargarMedia(data.media_id, MAX);
  if (!archivo) return new NextResponse("Meta ya no tiene este archivo (los guarda unos 30 días).", { status: 410 });
  const mime = (archivo.mime || data.media_mime || "").split(";")[0].trim().toLowerCase();
  if (!PERMITIDO.test(mime)) return new NextResponse(null, { status: 415 });
  return new NextResponse(new Uint8Array(archivo.bytes), {
    headers: {
      "content-type": mime,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
    },
  });
}
