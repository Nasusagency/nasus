import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { cancelar, crearBorrador, programar, sugerirTexto, tablerosDe, vigente } from "@/lib/asistente/publicaciones-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Publicaciones en redes. Dueño o encargado con su propia sesión (o la CONTRASEÑA), mismo origen; nunca el
 * soporte de Nasus (publica a nombre del negocio). Acciones: subir (borrador + URL firmada), sugerir (Haiku),
 * programar (= el SÍ) y cancelar.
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
  if (!vigente(espacio)) return NextResponse.json({ error: "no_incluido" }, { status: 403 });

  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "";
  try {
    switch (b?.accion) {
      case "subir": {
        const r = await crearBorrador(espacio, quien.miembroId, b.mime, b.tamano);
        return typeof r === "string" ? NextResponse.json({ error: r }, { status: 400 }) : NextResponse.json(r);
      }
      case "sugerir": {
        const r = await sugerirTexto(espacio, id, b.idea);
        if (r === "no_existe" || r === "limite" || r === "fallo") return NextResponse.json({ error: r }, { status: r === "no_existe" ? 404 : r === "limite" ? 429 : 502 });
        return NextResponse.json({ texto: r });
      }
      case "programar": {
        const r = await programar(espacio, id, b.texto, b.cuentas, b.cuando, b.tableros);
        return r === "ok" ? NextResponse.json({ ok: true }) : NextResponse.json({ error: r }, { status: r === "no_existe" ? 404 : 400 });
      }
      case "tableros": {
        const t = await tablerosDe(espacio, typeof b.cuenta === "string" ? b.cuenta : "").catch(() => null);
        return t ? NextResponse.json({ tableros: t }) : NextResponse.json({ error: "destinos" }, { status: 400 });
      }
      case "cancelar":
        return await cancelar(espacio.id, id) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "no_existe" }, { status: 404 });
      default:
        return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
    }
  } catch (err) {
    console.error("[asistente/publicaciones]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
