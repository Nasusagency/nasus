import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { ErrorDominio, iniciarDominio, quitarDominio, revisarDominio } from "@/lib/asistente/correo-dominio";

export const dynamic = "force-dynamic";

/**
 * Correo con el dominio del negocio: dar de alta (`iniciar`), revisar los DNS (`verificar`) o quitarlo.
 * Dueño o encargado con sesión propia, mismo origen, módulo «correos» encendido.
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
  if (!moduloActivo(espacio.plan, espacio.modulos, "correos")) return NextResponse.json({ error: "no_incluido" }, { status: 403 });
  if (espacio.estado === "vencido") return NextResponse.json({ error: "vencido" }, { status: 403 });

  const b = await req.json().catch(() => null) as { accion?: unknown; correo?: unknown } | null;
  try {
    if (b?.accion === "iniciar") return NextResponse.json({ ok: true, dominio: await iniciarDominio(espacio.id, b.correo) });
    if (b?.accion === "verificar") return NextResponse.json({ ok: true, dominio: await revisarDominio(espacio.id, true) });
    if (b?.accion === "quitar") { await quitarDominio(espacio.id); return NextResponse.json({ ok: true }); }
    return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  } catch (err) {
    if (err instanceof ErrorDominio) return NextResponse.json({ error: err.codigo, mensaje: err.message }, { status: err.codigo === "resend" || err.codigo === "no_configurado" ? 502 : 400 });
    console.error("[asistente/correo-dominio]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
