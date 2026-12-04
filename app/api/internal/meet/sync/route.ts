import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync } from "@/lib/google-ads/endpoint-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { conectado, sincronizarMeet } from "@/lib/google/meet";

export const maxDuration = 300;

/**
 * Sincronización periódica de Meet (pg_cron, migración 0037). Mismo token de Vault que
 * los avisos (x-avisos-token), o Bearer CRON_SECRET, o sesión de admin. Sin credencial: 404.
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
  if (!(await conectado())) return NextResponse.json({ omitido: "sin_conectar" });
  try {
    return NextResponse.json(await sincronizarMeet(24));
  } catch (err) {
    console.error(`[meet] sync_fallo ${err instanceof Error ? err.message.slice(0, 40) : "error"}`);
    return NextResponse.json({ error: "meet_failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
