import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { limpiarHistorial } from "@/lib/admin/ia/core";
import { conversar } from "@/lib/admin/ia/agente";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Nasus IA: solo con sesión de admin y desde el mismo origen. La conversación no se guarda (vive en el navegador). */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  const body = await req.json().catch(() => null) as { mensajes?: unknown } | null;
  const historial = limpiarHistorial(body?.mensajes);
  if (!historial) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  try {
    return NextResponse.json(await conversar(historial));
  } catch (err) {
    console.error("[admin/ia]", err instanceof Error ? err.message.slice(0, 80) : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
