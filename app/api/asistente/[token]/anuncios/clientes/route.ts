import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { evaluarPrueba } from "@/lib/asistente/core";
import { moduloActivo } from "@/lib/asistente/modulos";
import { ligarOrigen } from "@/lib/asistente/anuncios-clientes-store";
import { permitirUso } from "@/lib/seguridad/limites";

export const dynamic = "force-dynamic";

/** Guardar como cliente a quien escribió desde un anuncio. Dueño o encargado (nunca el soporte), mismo origen. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const { token } = await params;
  const espacio = /^[0-9a-f]{64}$/.test(token) ? await store.getEspacioPorToken(token).catch(() => null) : null;
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien || quien.via === "soporte") return new NextResponse(null, { status: 401 });
  if (quien.rol === "equipo" || !moduloActivo(espacio.plan, espacio.modulos, "anuncios") || !evaluarPrueba(espacio, 0).permitido) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  if (!(await permitirUso("asistente-anuncio-cliente", espacio.id, 100, 3_600_000))) return NextResponse.json({ error: "limite" }, { status: 429 });
  const b = await req.json().catch(() => null) as { id?: unknown; nombre?: unknown } | null;
  try {
    const r = await ligarOrigen(espacio.id, typeof b?.id === "string" ? b.id : "", b?.nombre);
    return r === "ok" ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r }, { status: 400 });
  } catch (err) {
    console.error("[asistente/anuncios] ligar", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
