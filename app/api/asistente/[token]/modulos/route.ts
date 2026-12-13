import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { esModuloId, incluido } from "@/lib/asistente/modulos";
import { pausar } from "@/lib/asistente/anuncios-campanas";
import { guardarModulo } from "@/lib/asistente/esquema-store";

export const dynamic = "force-dynamic";

/**
 * Encender o apagar un módulo desde Ajustes del tablero: sesión de dueño o encargado (o la contraseña del dueño),
 * cookie SameSite=Lax y petición del mismo origen. Solo módulos que el plan incluye.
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
  if (!puede(quien.rol, "modulos")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });

  const body = await req.json().catch(() => null) as { modulo?: unknown; encendido?: unknown } | null;
  if (!body || !esModuloId(body.modulo) || typeof body.encendido !== "boolean") return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  if (!incluido(espacio.plan, body.modulo)) return NextResponse.json({ error: "no_incluido" }, { status: 403 });
  try {
    await guardarModulo(espacio.id, espacio.plan, espacio.modulos, body.modulo, body.encendido);
    // Apagar anuncios pausa lo que Nasus haya encendido en Meta (nunca se queda gastando sin pantalla).
    if (body.modulo === "anuncios" && !body.encendido) await pausar(espacio.id, null).catch(() => null);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[asistente/modulos]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
