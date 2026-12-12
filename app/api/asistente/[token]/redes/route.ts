import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esRedId, redIncluida, servicioRed } from "@/lib/asistente/redes";
import { desconectar } from "@/lib/asistente/redes-store";
import { cancelar, solicitar } from "@/lib/asistente/conexiones-store";

export const dynamic = "force-dynamic";

/**
 * Desconectar una cuenta de red, o «Avísame cuando esté» para una red que aún no se puede conectar.
 * Dueño o encargado con su propia sesión, mismo origen; nunca el soporte de Nasus.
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
  if (quien.via === "soporte" || !puede(quien.rol, "modulos")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });

  const b = await req.json().catch(() => null) as { accion?: unknown; id?: unknown; red?: unknown } | null;
  try {
    if (b?.accion === "desconectar" && typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id)) {
      return await desconectar(espacio.id, b.id) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
    }
    if ((b?.accion === "avisame" || b?.accion === "cancelar") && esRedId(b.red)) {
      if (!moduloActivo(espacio.plan, espacio.modulos, "redes") || !redIncluida(espacio.plan, b.red)) return NextResponse.json({ error: "no_incluido" }, { status: 403 });
      if (b.accion === "cancelar") await cancelar(espacio.id, servicioRed(b.red));
      else await solicitar(espacio, servicioRed(b.red), null, "Quiere conectar esta red cuando esté disponible.");
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  } catch (err) {
    console.error("[asistente/redes]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
