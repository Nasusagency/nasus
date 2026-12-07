import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as authorizeAdsSync } from "@/lib/google-ads/endpoint-auth";
import { sincronizarAnuncios } from "@/lib/asistente/anuncios-sync";

/** Cron diario (Vercel, Authorization: Bearer CRON_SECRET): anuncios de los negocios Pro Max. */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const auth = await authorizeAdsSync({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const r = await sincronizarAnuncios(3);
    console.info(`[asistente-anuncios] ${r.espacios} negocios, ${r.filas} filas, ${r.errores} con error`);
    return NextResponse.json(r);
  } catch (err) {
    console.error("[asistente-anuncios]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
