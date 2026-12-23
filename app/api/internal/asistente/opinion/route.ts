import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, authorizeGoogleAdsSync as autorizarCron } from "@/lib/google-ads/endpoint-auth";
import { analizarTodos } from "@/lib/asistente/opinion-store";
import { enviarTextoAsistente } from "@/lib/asistente/enviar";
import { createServiceClient } from "@/lib/supabase/service";

/** Cron diario (Vercel, Authorization: Bearer CRON_SECRET): lee las pláticas nuevas de los negocios Pro Max. */
export const maxDuration = 300;

const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");

export async function GET(request: NextRequest) {
  const auth = await autorizarCron({ adminCookie: request.cookies.get(ADMIN_COOKIE)?.value, authorization: request.headers.get("authorization") });
  if (!auth) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    const r = await analizarTodos(async (e, n) => {
      const { data: dueno } = await createServiceClient()!.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", e.id).eq("rol", "dueno").limit(1).maybeSingle();
      // Solo si habló con su asistente hace poco (ventana de WhatsApp). Sin nombres ni lo que dijeron.
      if (!dueno?.numero || !dueno.contexto_at || Date.now() - Date.parse(dueno.contexto_at) >= 23 * 3_600_000) return;
      await enviarTextoAsistente(dueno.numero, `😟 ${n === 1 ? "Un cliente espera" : `${n} clientes esperan`} que alguien le${n === 1 ? "" : "s"} escriba: quedó algo sin resolver.\nMíralo aquí: ${sitio()}/asistente/${e.token}/opinion`).catch(() => null);
    }, Date.now() + 240_000);
    console.info(`[asistente/opinion] ${r.negocios} negocios, ${r.lecturas} lecturas, ${r.errores} con error`);
    return NextResponse.json(r);
  } catch (err) {
    console.error("[asistente/opinion]", err instanceof Error ? err.message.slice(0, 40) : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
