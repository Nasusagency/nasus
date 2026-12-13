import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as authorizeAdsSync } from "@/lib/google-ads/endpoint-auth";
import { sincronizarAnuncios } from "@/lib/asistente/anuncios-sync";
import { pausarSinAcceso } from "@/lib/asistente/anuncios-campanas";
import { moduloActivo } from "@/lib/asistente/modulos";
import { TOPES_ANUNCIOS } from "@/lib/asistente/anuncios-crear";
import { createServiceClient } from "@/lib/supabase/service";

/** ¿El espacio todavía puede tener anuncios encendidos? (vigente, con el módulo y con plan que tenga topes) */
async function puedeAnunciar(espacioId: string): Promise<boolean> {
  const { data } = await createServiceClient()!.from("asistente_espacios").select("plan,modulos,estado").eq("id", espacioId).maybeSingle();
  const e = data as { plan: keyof typeof TOPES_ANUNCIOS; modulos: Record<string, boolean> | null; estado: string } | null;
  return !!e && e.estado !== "vencido" && !!TOPES_ANUNCIOS[e.plan] && moduloActivo(e.plan, e.modulos, "anuncios");
}

/** Cron diario (Vercel, Authorization: Bearer CRON_SECRET): anuncios de los negocios Pro Max. */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const auth = await authorizeAdsSync({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const pausadas = await pausarSinAcceso(puedeAnunciar).catch(() => 0);
    if (pausadas) console.info(`[asistente-anuncios] ${pausadas} campañas pausadas por espacio sin acceso`);
    const r = await sincronizarAnuncios(3);
    console.info(`[asistente-anuncios] ${r.espacios} negocios, ${r.filas} filas, ${r.errores} con error`);
    return NextResponse.json(r);
  } catch (err) {
    console.error("[asistente-anuncios]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
