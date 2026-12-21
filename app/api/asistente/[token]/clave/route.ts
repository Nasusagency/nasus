import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { COOKIE_MAX_AGE, cookieTablero, firmaAcceso, hashClave } from "@/lib/asistente/clave";
import { claveValida } from "@/lib/asistente/core";

export const dynamic = "force-dynamic";

/**
 * Poner, cambiar o quitar la contraseña del tablero desde Ajustes. Solo el dueño (su sesión o la contraseña actual),
 * nunca el soporte de Nasus; mismo origen. Se guarda solo el hash. Cambiarla cierra los otros dispositivos que
 * entraron con ella; este se queda dentro.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.rol !== "dueno" || quien.via === "soporte") return NextResponse.json({ error: "sin_permiso" }, { status: 403 });

  const body = await req.json().catch(() => null) as { clave?: unknown; quitar?: unknown } | null;
  const quitar = body?.quitar === true;
  if (!quitar && !claveValida(body?.clave)) return NextResponse.json({ error: "clave_invalida" }, { status: 400 });
  try {
    const hash = quitar ? null : hashClave(body!.clave as string);
    await store.setClaveTablero(espacio.id, hash);
    const res = NextResponse.json({ ok: true });
    const firma = hash ? firmaAcceso(token, hash) : null;
    if (firma && quien.via === "clave") res.cookies.set(cookieTablero(token), firma, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
    return res;
  } catch (err) {
    console.error("[asistente/clave]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
