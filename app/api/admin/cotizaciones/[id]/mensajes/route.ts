import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { normalizarMensajes } from "@/lib/cotizaciones/core";
import { destinoDe, enlacePublico, mejorarMensajes } from "@/lib/cotizaciones/envio";
import { obtenerCotizacion } from "@/lib/cotizaciones/store";

export const maxDuration = 60;

/** Redacta el asunto, el correo y el WhatsApp con IA a partir de los actuales. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const cot = await obtenerCotizacion((await params).id);
  if (!cot) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const body = await req.json().catch(() => ({})) as { mensajes?: unknown };
  try {
    const mensajes = await mejorarMensajes(cot, normalizarMensajes(body.mensajes, enlacePublico(cot)), await destinoDe(cot));
    return NextResponse.json({ mensajes });
  } catch (err) {
    console.error(`[cotizador] mensajes_fallo ${err instanceof Error ? err.message.slice(0, 40) : "error"}`);
    return NextResponse.json({ error: "ia", message: "La IA no pudo redactar; edita el texto a mano." }, { status: 502 });
  }
}
