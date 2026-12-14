import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { moduloActivo } from "@/lib/asistente/modulos";
import { COOKIE_OAUTH, MINUTOS_OAUTH, nuevoEstado } from "@/lib/asistente/redes-estado";
import { mpNegocioConfigurado, urlAutorizarMp } from "@/lib/asistente/mercadopago-negocio";

export const dynamic = "force-dynamic";

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/**
 * Conectar la cuenta de Mercado Pago del negocio para cobrar con enlace en la caja. Solo el dueño (es a dónde
 * llega el dinero), con su sesión o la contraseña; nunca el soporte de Nasus.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const volver = (error: string) => NextResponse.redirect(new URL(`/asistente/${token}/conexiones?mp_error=${error}#mercadopago`, req.url), 303);
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return NextResponse.redirect(new URL(`/asistente/${token}/conexiones`, req.url), 303);
  if (quien.via === "soporte" || quien.rol !== "dueno") return volver("sin_permiso");
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja") || espacio.estado === "vencido") return volver("no_incluido");
  if (!mpNegocioConfigurado()) return volver("no_disponible");
  try {
    const e = nuevoEstado(secreto(), { espacioId: espacio.id, miembroId: quien.miembroId, proveedor: "mercadopago" });
    const res = NextResponse.redirect(urlAutorizarMp(e.state), 303);
    res.cookies.set(COOKIE_OAUTH, e.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: MINUTOS_OAUTH * 60 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  } catch (err) {
    console.error("[asistente/mp/conectar]", err instanceof Error ? err.message : "error");
    return volver("fallo");
  }
}
