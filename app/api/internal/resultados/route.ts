import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as autorizarCron } from "@/lib/google-ads/endpoint-auth";
import { correrResultados } from "@/lib/resultados/store";

export const maxDuration = 60;

/** Cron diario (Vercel, Authorization: Bearer CRON_SECRET; 4:40 a.m. de México, después de Facturación): gastos fijos y aviso del mes. */
export async function GET(request: NextRequest) {
  const auth = await autorizarCron({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const r = await correrResultados();
    return r ? NextResponse.json(r) : NextResponse.json({ error: "sin_base" }, { status: 503 });
  } catch {
    console.error("[resultados] corrida");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
