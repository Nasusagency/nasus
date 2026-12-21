import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as autorizarCron } from "@/lib/google-ads/endpoint-auth";
import { correrFacturacion } from "@/lib/facturacion/motor";

export const maxDuration = 300;

/**
 * Cron diario (Vercel, Authorization: Bearer CRON_SECRET; 4:20 a.m. de México): anota los cobros de cada proveedor,
 * recupera comprobantes a medias, factura, hace la global del mes anterior y avisa. Repetible sin duplicar nada.
 */
export async function GET(request: NextRequest) {
  const auth = await autorizarCron({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const r = await correrFacturacion();
    if (!r) return NextResponse.json({ error: "sin_base" }, { status: 503 });
    console.info(`[facturacion] ${r.suscripciones} suscripciones, ${r.cobrosNuevos} cobros, ${r.facturadas} facturas, ${r.errores.length} errores`);
    return NextResponse.json(r);
  } catch {
    console.error("[facturacion] corrida");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
