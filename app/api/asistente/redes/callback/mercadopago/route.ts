import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { moduloActivo } from "@/lib/asistente/modulos";
import { COOKIE_OAUTH, leerEstado } from "@/lib/asistente/redes-estado";
import { conectarMp, mpNegocioConfigurado } from "@/lib/asistente/mercadopago-negocio";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/** ¿Quien empezó sigue siendo dueño? (con la contraseña no hay miembro: la contraseña es del dueño). */
async function sigueDueno(espacioId: string, miembroId: string | null): Promise<boolean> {
  if (!miembroId) return true;
  const db = createServiceClient();
  if (!db) return false;
  const { data, error } = await db.from("asistente_miembros").select("rol").eq("espacio_id", espacioId).eq("id", miembroId).maybeSingle();
  return !error && data?.rol === "dueno";
}

/**
 * Regreso del permiso de Mercado Pago (URL fija registrada en la app de Nasus). `state` + cookie firmada atan el
 * regreso al navegador que empezó: sin ellos no se guarda nada. El token va directo a Vault.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const estado = leerEstado(secreto(), q.get("state"), req.cookies.get(COOKIE_OAUTH)?.value, "mercadopago");
  if (!estado) return new NextResponse("El enlace venció. Vuelve a tu tablero e inténtalo de nuevo.", { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  const espacio = await store.getEspacio(estado.e).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const volver = (extra: string) => {
    const res = NextResponse.redirect(new URL(`/asistente/${espacio.token}/conexiones?${extra}#mercadopago`, req.url), 303);
    res.cookies.set(COOKIE_OAUTH, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: 0 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  };
  const code = q.get("code");
  if (q.get("error") || !code) return volver("mp_error=cancelado");
  if (!mpNegocioConfigurado() || !moduloActivo(espacio.plan, espacio.modulos, "caja") || espacio.estado === "vencido") return volver("mp_error=no_incluido");
  if (!await sigueDueno(espacio.id, estado.m)) return volver("mp_error=sin_permiso");
  try {
    await conectarMp(espacio.id, estado.m, code);
    return volver("mp=conectado");
  } catch (err) {
    console.error("[asistente/mp/callback]", err instanceof Error ? err.message : "error");
    return volver("mp_error=fallo");
  }
}
