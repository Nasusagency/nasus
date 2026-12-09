import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync } from "@/lib/google-ads/endpoint-auth";
import { createServiceClient } from "@/lib/supabase/service";
import { procesarRecordatorios } from "@/lib/whatsapp/avisos-admin";
import { procesarSeguimientos } from "@/lib/crm/interacciones";
import { procesarAsistente } from "@/lib/asistente/avisos";

export const maxDuration = 60;

/**
 * Recordatorios de avisos al admin. Lo llama pg_cron (Supabase) cada minuto
 * con x-avisos-token, cuyo valor vive solo en Supabase Vault; también acepta
 * Bearer CRON_SECRET o una sesión de admin. Sin credencial: 404.
 */
async function autorizado(req: NextRequest): Promise<boolean> {
  const base = await authorizeGoogleAdsSync({
    adminCookie: req.cookies.get(ADMIN_COOKIE)?.value,
    authorization: req.headers.get("authorization"),
  });
  if (base) return true;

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
    const result = await procesarRecordatorios();
    const seguimientos = await procesarSeguimientos().catch(() => ({ enviados: 0 }));
    const asistente = await procesarAsistente().catch(() => ({ avisos: 0, activados: 0, cancelados: 0, vencidos: 0, seguimientos: 0, recordatorios: 0 }));
    return NextResponse.json({ ...result, seguimientos: seguimientos.enviados, asistente });
  } catch (err) {
    console.error("[whatsapp/avisos]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "avisos_failed" }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
