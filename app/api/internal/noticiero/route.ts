import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as autorizarCron } from "@/lib/google-ads/endpoint-auth";
import { correrDiario } from "@/lib/noticiero/diario";

export const maxDuration = 300;

/** Cron diario (Vercel, Authorization: Bearer CRON_SECRET; 8:20 a.m. de México): el resumen del noticiero a quien está en la lista. */
export async function GET(request: NextRequest) {
  const auth = await autorizarCron({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (auth !== "cron") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    return NextResponse.json((await correrDiario()) ?? { apagado: true });
  } catch (err) {
    console.error("[noticiero/diario]", err instanceof Error ? err.message.slice(0, 60) : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
