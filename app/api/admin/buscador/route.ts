import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { ScError, enviarSitemap, revisarIndexacion } from "@/lib/google/search-console";
import { mismoOrigen } from "@/lib/simulador/flujo";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Search Console desde el panel: reenviar el sitemap o preguntar qué páginas están indexadas. Solo admin. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!mismoOrigen(req)) return NextResponse.json({ mensaje: "Origen no permitido." }, { status: 403 });
  const b = await req.json().catch(() => null) as { accion?: unknown; desde?: unknown } | null;
  try {
    if (b?.accion === "sitemap") { await enviarSitemap(); return NextResponse.json({ ok: true }); }
    if (b?.accion === "indexacion") return NextResponse.json(await revisarIndexacion(b.desde));
    return NextResponse.json({ mensaje: "Acción inválida." }, { status: 400 });
  } catch (err) {
    console.error("[search-console]", err instanceof ScError ? err.message : "error");
    return NextResponse.json({ mensaje: "Google no lo aceptó. Vuelve a conectar o intenta más tarde." }, { status: 502 });
  }
}
