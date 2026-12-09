import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import * as store from "@/lib/asistente/store";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { esModuloId, incluido } from "@/lib/asistente/modulos";
import { guardarModulo } from "@/lib/asistente/esquema-store";

export const dynamic = "force-dynamic";

/**
 * Encender o apagar un módulo desde Ajustes del tablero. Igual que «Tu WhatsApp»: exige tablero protegido con
 * CONTRASEÑA (cookie firmada, SameSite=Lax) y petición del mismo origen. Solo módulos que el plan incluye.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  if (!espacio.tablero_clave_hash) return NextResponse.json({ error: "sin_contrasena" }, { status: 403 });
  if (!accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) return new NextResponse(null, { status: 401 });

  const body = await req.json().catch(() => null) as { modulo?: unknown; encendido?: unknown } | null;
  if (!body || !esModuloId(body.modulo) || typeof body.encendido !== "boolean") return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  if (!incluido(espacio.plan, body.modulo)) return NextResponse.json({ error: "no_incluido" }, { status: 403 });
  try {
    await guardarModulo(espacio.id, espacio.plan, espacio.modulos, body.modulo, body.encendido);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[asistente/modulos]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
