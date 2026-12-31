import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync } from "@/lib/google-ads/endpoint-auth";
import { vuelta } from "@/lib/academia/avisos-store";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reloj de la academia: abre y cierra los días a su hora y le avisa a quien haga falta. Lo llama pg_cron cada cinco minutos (0112)
 * con x-avisos-token, cuyo valor vive solo en Supabase Vault; también acepta Bearer CRON_SECRET o sesión de admin. Sin credencial: 404.
 */
async function autorizado(req: NextRequest): Promise<boolean> {
  if (await authorizeGoogleAdsSync({ adminCookie: req.cookies.get(ADMIN_COOKIE)?.value, authorization: req.headers.get("authorization") })) return true;
  const token = req.headers.get("x-avisos-token"), db = token && /^[0-9a-f]{64}$/.test(token) ? createServiceClient() : null; if (!db) return false;
  const { data, error } = await db.rpc("avisos_cron_token_valido", { token });
  return !error && data === true;
}
export async function POST(req: NextRequest) {
  if (!(await autorizado(req))) return new NextResponse(null, { status: 404 });
  try { const r = await vuelta(); if (r.fallas) console.error("[academia] reloj", r.fallas); return NextResponse.json(r); }
  catch (err) { console.error("[academia] reloj", err instanceof Error ? err.message.slice(0, 40) : "error"); return NextResponse.json({ error: "reloj" }, { status: 500 }); }
}
