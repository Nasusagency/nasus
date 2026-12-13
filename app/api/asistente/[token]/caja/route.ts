import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { numeroDeIdentidad } from "@/lib/asistente/chat-web";
import { moduloActivo } from "@/lib/asistente/modulos";
import { MENSAJES_CAJA, validarVenta } from "@/lib/asistente/caja";
import { registrarVentaCaja } from "@/lib/asistente/caja-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Cobrar en la caja del tablero. Sesión de la persona (o la contraseña del dueño), mismo origen y módulo «caja».
 * Cualquier rol cobra (es operación diaria); el soporte de Nasus no vende por el negocio.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte", message: "El soporte de Nasus no cobra por el negocio." }, { status: 403 });
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja")) return NextResponse.json({ error: "modulo", message: "La caja está apagada." }, { status: 403 });

  const v = validarVenta(await req.json().catch(() => null));
  if (!v.ok) return NextResponse.json({ error: v.codigo, message: MENSAJES_CAJA[v.codigo] ?? "Revisa la venta." }, { status: 400 });
  try {
    const numero = await numeroDeIdentidad(espacio.id, quien);
    if (!numero) return NextResponse.json({ error: "sin_miembro" }, { status: 403 });
    const r = await registrarVentaCaja(espacio, numero, v.venta);
    if (!r.ok) return NextResponse.json({ error: r.codigo, message: MENSAJES_CAJA[r.codigo] ?? "No se pudo registrar." }, { status: 409 });
    return NextResponse.json({ ok: true, lineas: r.lineas, debeAhora: r.debeAhora, total: v.venta.total });
  } catch (err) {
    console.error("[asistente/caja]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", message: "No se pudo registrar. Intenta de nuevo." }, { status: 500 });
  }
}
