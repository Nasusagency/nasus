import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { numeroDeIdentidad } from "@/lib/asistente/chat-web";
import { moduloActivo } from "@/lib/asistente/modulos";
import { MENSAJES_CAJA, validarPagoCaja, validarVenta } from "@/lib/asistente/caja";
import { anularVentaCaja, corteHoy, registrarPagoCaja, registrarVentaCaja } from "@/lib/asistente/caja-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function abrir(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: new NextResponse(null, { status: 404 }) } as const;
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { error: new NextResponse(null, { status: 404 }) } as const;
  const quien = await accesoApi(token, espacio);
  if (!quien) return { error: new NextResponse(null, { status: 401 }) } as const;
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja")) return { error: NextResponse.json({ error: "modulo", message: "La caja está apagada." }, { status: 403 }) } as const;
  return { espacio, quien } as const;
}

/** Corte de caja de hoy. Lectura: también la ve el soporte de Nasus. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir((await params).token);
  if ("error" in a) return a.error;
  try {
    return NextResponse.json({ ok: true, corte: await corteHoy(a.espacio) }, { headers: { "cache-control": "private, no-store" } });
  } catch (err) {
    console.error("[asistente/caja]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}

/**
 * Cobrar en la caja del tablero. Sesión de la persona (o la contraseña del dueño), mismo origen y módulo «caja».
 * Cualquier rol cobra (es operación diaria); el soporte de Nasus no vende por el negocio.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const a = await abrir(token);
  if ("error" in a) return a.error;
  const { espacio, quien } = a;
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte", message: "El soporte de Nasus no cobra por el negocio." }, { status: 403 });

  const cuerpo = await req.json().catch(() => null) as Record<string, unknown> | null;
  const accion = cuerpo?.accion === "pago" || cuerpo?.accion === "anular" ? cuerpo.accion : "venta";
  const mal = (codigo: string, status = 400) => NextResponse.json({ error: codigo, message: MENSAJES_CAJA[codigo] ?? "Revisa los datos." }, { status });
  try {
    const numero = await numeroDeIdentidad(espacio.id, quien);
    if (!numero) return NextResponse.json({ error: "sin_miembro" }, { status: 403 });
    if (accion === "anular") {
      const ventaId = typeof cuerpo?.ventaId === "string" && /^[0-9a-f-]{36}$/i.test(cuerpo.ventaId) ? cuerpo.ventaId : null;
      if (!ventaId) return mal("venta_no_encontrada");
      const r = await anularVentaCaja(espacio, ventaId, numero, quien.rol);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, r.codigo === "sin_permiso" ? 403 : 409);
    }
    if (accion === "pago") {
      const p = validarPagoCaja(cuerpo);
      if (!p.ok) return mal(p.codigo);
      const r = await registrarPagoCaja(espacio, numero, p.pago);
      return r.ok ? NextResponse.json({ ok: true, debeAhora: r.debeAhora }) : mal(r.codigo, 409);
    }
    const v = validarVenta(cuerpo);
    if (!v.ok) return mal(v.codigo);
    const r = await registrarVentaCaja(espacio, numero, v.venta);
    if (!r.ok) return NextResponse.json({ error: r.codigo, message: MENSAJES_CAJA[r.codigo] ?? "No se pudo registrar." }, { status: 409 });
    return NextResponse.json({ ok: true, lineas: r.lineas, debeAhora: r.debeAhora, total: v.venta.total, formaPago: v.venta.formaPago });
  } catch (err) {
    console.error("[asistente/caja]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", message: "No se pudo registrar. Intenta de nuevo." }, { status: 500 });
  }
}
