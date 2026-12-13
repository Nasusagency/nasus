import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { chatearWeb, numeroDeIdentidad, CHAT_MAX } from "@/lib/asistente/chat-web";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Chat con el asistente desde el tablero. Exige sesión de la persona (o la contraseña del dueño), cookie
 * SameSite=Lax y mismo origen. El soporte de Nasus no escribe por el negocio. Mismos topes que WhatsApp.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte" }, { status: 403 });

  const body = await req.json().catch(() => null) as { texto?: unknown } | null;
  const texto = typeof body?.texto === "string" ? body.texto.trim() : "";
  if (!texto || texto.length > CHAT_MAX) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  try {
    const numero = await numeroDeIdentidad(espacio.id, quien);
    if (!numero) return NextResponse.json({ error: "sin_miembro" }, { status: 403 });
    const respuestas = await chatearWeb(numero, texto, quien.via !== "sesion");
    if (!respuestas) return NextResponse.json({ error: "apagado" }, { status: 503 });
    return NextResponse.json({ respuestas });
  } catch (err) {
    console.error("[asistente/chat]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
