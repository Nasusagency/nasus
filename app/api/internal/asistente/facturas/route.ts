import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as autorizarCron } from "@/lib/google-ads/endpoint-auth";
import { correrFacturasNegocios } from "@/lib/asistente/facturas-auto";

export const maxDuration = 300;

/** Cron diario (CRON_SECRET): facturación automática de cada negocio con su propia cuenta de Facturama. Repetible. */
export async function GET(request: NextRequest) {
  const auth = await autorizarCron({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const r = await correrFacturasNegocios();
    console.info(`[asistente/facturas-auto] ${r.negocios} negocios, ${r.individuales} facturas, ${r.globales} globales, ${r.errores.length} errores`);
    return NextResponse.json(r);
  } catch (err) {
    console.error("[asistente/facturas-auto]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
