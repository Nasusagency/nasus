import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { NextResponse, type NextRequest } from "next/server";
import * as store from "@/lib/asistente/store";
import { COOKIE_MAX_AGE, cookieTablero, firmaAcceso, verificarClave } from "@/lib/asistente/clave";

export const dynamic = "force-dynamic";

// Límite de intentos por enlace + red.
const VENTANA_MS = 15 * 60 * 1000, MAX_INTENTOS = 8;

/** Formulario del tablero: valida la contraseña y deja una cookie firmada en este dispositivo (~1 año). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const volver = (e?: string) => NextResponse.redirect(new URL(`/asistente/${token}${e ? `?e=${e}` : ""}`, req.url), 303);
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) return new NextResponse("No encontrado", { status: 404 });
  if (!espacio.tablero_clave_hash) return volver();
  if (!(await permitirUso("asistente-clave", `${token.slice(0, 16)}:${ipDe(req.headers)}`, MAX_INTENTOS, VENTANA_MS))) return volver("limite");
  const form = await req.formData().catch(() => null);
  const clave = typeof form?.get("clave") === "string" ? String(form?.get("clave")) : "";
  if (!clave || !verificarClave(clave, espacio.tablero_clave_hash)) return volver("1");
  const firma = firmaAcceso(token, espacio.tablero_clave_hash);
  if (!firma) return volver("config");
  const res = volver();
  res.cookies.set(cookieTablero(token), firma, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
  return res;
}
