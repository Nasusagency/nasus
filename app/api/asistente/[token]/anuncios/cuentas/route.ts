import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { desconectarCuentaAnuncios } from "@/lib/asistente/anuncios-cuentas";

export const dynamic = "force-dynamic";

/** Desconectar una cuenta publicitaria. Dueño o encargado con su propia sesión, mismo origen; nunca el soporte. */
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

  const b = await req.json().catch(() => null) as { accion?: unknown; id?: unknown } | null;
  if (b?.accion !== "desconectar" || typeof b.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  try {
    return await desconectarCuentaAnuncios(espacio.id, b.id) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
  } catch (err) {
    console.error("[asistente/anuncios/cuentas]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
