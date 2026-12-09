import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { enviarCotizacion } from "@/lib/cotizaciones/envio";
import type { CanalEnvio } from "@/lib/cotizaciones/core";

export const maxDuration = 60;

/** { canales: ("correo"|"whatsapp"|"manual")[], correo?, mensajes: { asunto, correo, whatsapp } } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { canales?: unknown; correo?: unknown; mensajes?: unknown };
  const canales = Array.isArray(body.canales) ? body.canales.filter((c): c is CanalEnvio => typeof c === "string") : [];
  const r = await enviarCotizacion((await params).id, {
    canales,
    correo: typeof body.correo === "string" ? body.correo.slice(0, 320) : undefined,
    mensajes: body.mensajes,
  });
  return r.ok
    ? NextResponse.json({ cotizacion: r.cotizacion, canales: r.canales })
    : NextResponse.json({ error: "envio", message: r.error, canales: r.canales }, { status: r.status });
}
