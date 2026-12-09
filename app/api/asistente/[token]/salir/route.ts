import { NextRequest, NextResponse } from "next/server";
import { cookieTablero } from "@/lib/asistente/clave";
import { cookieSesion } from "@/lib/asistente/sesion";

export const dynamic = "force-dynamic";

/** Cerrar sesión en este dispositivo (borra la sesión y la de contraseña). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const res = NextResponse.redirect(new URL(`/asistente/${token}`, req.url), 303);
  for (const nombre of [cookieSesion(token), cookieTablero(token)]) res.cookies.set(nombre, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
