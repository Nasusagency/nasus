import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esProveedorId, redesDe, redIncluida } from "@/lib/asistente/redes";
import { COOKIE_OAUTH, MINUTOS_OAUTH, nuevoEstado } from "@/lib/asistente/redes-estado";
import { configurado, urlAutorizar } from "@/lib/asistente/redes-oauth";

export const dynamic = "force-dynamic";

const secreto = () => process.env.ASISTENTE_TABLERO_SECRET || process.env.ADMIN_JWT_SECRET || "";

/**
 * Empieza a conectar una red: dueño o encargado con su propia sesión (o la contraseña del dueño), nunca el
 * soporte de Nasus (las cuentas son del negocio). Manda al inicio de sesión de la red; regresa al callback.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const p = req.nextUrl.searchParams.get("p");
  const volver = (error: string) => NextResponse.redirect(new URL(`/asistente/${token}/conexiones?redes_error=${error}#redes`, req.url), 303);
  if (!esProveedorId(p)) return volver("fallo");
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return NextResponse.redirect(new URL(`/asistente/${token}/conexiones`, req.url), 303);
  if (quien.via === "soporte" || !puede(quien.rol, "modulos")) return volver("sin_permiso");
  if (!moduloActivo(espacio.plan, espacio.modulos, "redes") || !redesDe(p).some((r) => redIncluida(espacio.plan, r))) return volver("no_incluido");
  if (!configurado(p)) return volver("no_disponible");

  try {
    const e = nuevoEstado(secreto(), { espacioId: espacio.id, miembroId: quien.miembroId, proveedor: p });
    const res = NextResponse.redirect(urlAutorizar(p, e.state, e.verificador), 303);
    res.cookies.set(COOKIE_OAUTH, e.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/asistente/redes/callback", maxAge: MINUTOS_OAUTH * 60 });
    res.headers.set("referrer-policy", "no-referrer");
    return res;
  } catch (err) {
    console.error("[asistente/redes/conectar]", err instanceof Error ? err.message : "error");
    return volver("fallo");
  }
}
