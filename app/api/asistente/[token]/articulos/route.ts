import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { moduloActivo } from "@/lib/asistente/modulos";
import { limpiarPedido, temaAutomatico } from "@/lib/asistente/articulos";
import { descartarArticulo, listarArticulos, pedirArticulo, publicarArticulo } from "@/lib/asistente/articulos-store";

export const dynamic = "force-dynamic";

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

/**
 * Artículos con un clic desde el tablero (módulo «seo», solo el dueño). «Escribe uno por mí» sin tema:
 * el tema lo elige la redacción con los datos del negocio. La vista previa también llega por WhatsApp y
 * nada se publica sin que el dueño lo toque. El soporte de Nasus no pide ni publica por el negocio.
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
  if (quien.via === "soporte" || quien.rol !== "dueno") return NextResponse.json({ error: "sin_permiso", mensaje: "Solo el dueño puede pedir y publicar artículos." }, { status: 403 });
  if (!moduloActivo(espacio.plan, espacio.modulos, "seo") || espacio.estado === "vencido") return NextResponse.json({ error: "no_incluido" }, { status: 403 });

  const b = await req.json().catch(() => null) as { accion?: unknown; tema?: unknown; id?: unknown } | null;
  try {
    if (b?.accion === "pedir") {
      const miembros = await store.listarMiembros(espacio.id);
      const yo = miembros.find((m) => m.id === quien.miembroId) ?? miembros.find((m) => m.rol === "dueno");
      if (!yo) return NextResponse.json({ error: "sin_miembro" }, { status: 409 });
      const { articulos } = await listarArticulos(espacio.id);
      const escrito = typeof b.tema === "string" ? b.tema.trim() : "";
      const pedido = escrito ? limpiarPedido(escrito, null) : temaAutomatico(articulos.map((a) => a.titulo ?? a.tema));
      if (!pedido) return NextResponse.json({ error: "datos_invalidos", mensaje: "Escribe un tema más corto." }, { status: 400 });
      return NextResponse.json({ ok: true, mensaje: await pedirArticulo(espacio.id, yo.numero, pedido) });
    }
    if ((b?.accion === "publicar" || b?.accion === "descartar") && esId(b.id)) {
      const { articulos } = await listarArticulos(espacio.id);
      const art = articulos.find((a) => a.id === b.id && a.estado === "borrador");
      if (!art) return NextResponse.json({ error: "no_existe", mensaje: "Ese borrador ya no está disponible." }, { status: 404 });
      if (b.accion === "descartar") { await descartarArticulo(espacio.id, art.id); return NextResponse.json({ ok: true, mensaje: "Descartado." }); }
      return NextResponse.json({ ok: true, mensaje: await publicarArticulo(espacio.id, art, espacio.nombre) });
    }
    return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  } catch (err) {
    console.error("[asistente/articulos]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", mensaje: "No se pudo ahora. Intenta en unos minutos." }, { status: 500 });
  }
}
