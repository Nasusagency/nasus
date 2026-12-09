import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esServicioId, limpiarDato, limpiarNota } from "@/lib/asistente/conexiones";
import { cancelar, solicitar } from "@/lib/asistente/conexiones-store";

export const dynamic = "force-dynamic";

/**
 * Pedir o cancelar una conexión de anuncios. Dueño o encargado con sesión propia, mismo origen.
 * Requiere el módulo «anuncios»: lo pedido lo revisa y conecta la agencia, nunca se usa directo.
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
  if (!moduloActivo(espacio.plan, espacio.modulos, "anuncios")) return NextResponse.json({ error: "no_incluido" }, { status: 403 });

  const b = await req.json().catch(() => null) as { accion?: unknown; servicio?: unknown; dato?: unknown; nota?: unknown } | null;
  if (!b || !esServicioId(b.servicio)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  try {
    if (b.accion === "cancelar") { await cancelar(espacio.id, b.servicio); return NextResponse.json({ ok: true }); }
    if (b.accion !== "solicitar") return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
    const dato = limpiarDato(b.servicio, b.dato);
    if (dato === undefined) return NextResponse.json({ error: "dato_invalido" }, { status: 400 });
    await solicitar(espacio, b.servicio, dato, limpiarNota(b.nota));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[asistente/conexiones]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
