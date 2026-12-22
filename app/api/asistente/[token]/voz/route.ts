import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { evaluarPrueba } from "@/lib/asistente/core";
import { puede } from "@/lib/asistente/roles";
import { formClave } from "@/lib/asistente/leads-store";
import { limpiarInstrucciones } from "@/lib/asistente/whatsapp-ia";
import { incluyeVoz } from "@/lib/asistente/voz-sitio";
import { guardarVoz, vozSitioLista } from "@/lib/asistente/voz-sitio-store";

export const dynamic = "force-dynamic";

/** Encender y ajustar la voz del sitio. Dueño o encargado, mismo origen. Apagar siempre se puede. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const { token } = await params;
  const espacio = /^[0-9a-f]{64}$/.test(token) ? await store.getEspacioPorToken(token).catch(() => null) : null;
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (!puede(quien.rol, "modulos")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  const b = await req.json().catch(() => null) as { activa?: unknown; instrucciones?: unknown; precios?: unknown } | null;
  if (!b) return NextResponse.json({ error: "datos" }, { status: 400 });
  const activa = b.activa === true;
  if (activa && (!vozSitioLista() || !incluyeVoz(espacio.plan) || !evaluarPrueba(espacio, 0).permitido)) return NextResponse.json({ error: "no_disponible" }, { status: 403 });
  try {
    if (activa) await formClave(espacio.id); // el enlace público usa la misma clave del formulario
    await guardarVoz(espacio.id, { activa, instrucciones: limpiarInstrucciones(b.instrucciones), precios: b.precios === true });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[asistente/voz]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
