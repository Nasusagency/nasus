import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync } from "@/lib/google-ads/endpoint-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { procesarAutomatizaciones } from "@/lib/asistente/automatizaciones-store";

export const maxDuration = 60;

/**
 * Automatizaciones del asistente (Pro Max). Lo llama pg_cron cada 5 min (migración 0054) con
 * x-avisos-token, cuyo valor vive solo en Supabase Vault; también acepta Bearer CRON_SECRET o sesión de admin.
 * Sin credencial: 404. Registra solo conteos.
 */
async function autorizado(req: NextRequest): Promise<boolean> {
  if (await authorizeGoogleAdsSync({ adminCookie: req.cookies.get(ADMIN_COOKIE)?.value, authorization: req.headers.get("authorization") })) return true;
  const token = req.headers.get("x-avisos-token");
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return false;
  const db = createServiceClient();
  if (!db) return false;
  const { data, error } = await db.rpc("avisos_cron_token_valido", { token });
  return !error && data === true;
}

async function handle(req: NextRequest) {
  if (!(await autorizado(req))) return new NextResponse(null, { status: 404 });
  try {
    return NextResponse.json(await procesarAutomatizaciones());
  } catch (err) {
    console.error("[asistente/automatizaciones]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "automatizaciones_failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
