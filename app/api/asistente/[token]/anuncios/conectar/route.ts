import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { COOKIE_OAUTH, MINUTOS_OAUTH, nuevoEstado } from "@/lib/asistente/redes-estado";
import { anunciosConfigurado, urlAutorizarAnuncios } from "@/lib/asistente/anuncios-cuentas";

export const dynamic = "force-dynamic";

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/**
 * Empieza a conectar la cuenta publicitaria de Meta del negocio (fase 1 de lanzar anuncios): dueño o encargado
 * con su propia sesión (o la contraseña del dueño), nunca el soporte de Nasus. Regresa al callback de redes.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const volver = (error: string) => NextResponse.redirect(new URL(`/asistente/${token}/conexiones?anuncios_error=${error}#anuncios`, req.url), 303);
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return NextResponse.redirect(new URL(`/asistente/${token}/conexiones`, req.url), 303);
  if (quien.via === "soporte" || !puede(quien.rol, "modulos")) return volver("sin_permiso");
  if (!moduloActivo(espacio.plan, espacio.modulos, "anuncios") || espacio.estado === "vencido") return volver("no_incluido");
  if (!anunciosConfigurado()) return volver("no_disponible");

  try {
    const e = nuevoEstado(secreto(), { espacioId: espacio.id, miembroId: quien.miembroId, proveedor: "meta_ads" });
    const res = NextResponse.redirect(urlAutorizarAnuncios(e.state), 303);
    res.cookies.set(COOKIE_OAUTH, e.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: MINUTOS_OAUTH * 60 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  } catch (err) {
    console.error("[asistente/anuncios/conectar]", err instanceof Error ? err.message : "error");
    return volver("fallo");
  }
}
