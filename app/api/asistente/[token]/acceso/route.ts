import { NextResponse, type NextRequest } from "next/server";
import * as store from "@/lib/asistente/store";
import { COOKIE_MAX_AGE, cookieTablero, firmaAcceso, verificarClave } from "@/lib/asistente/clave";

export const dynamic = "force-dynamic";

// Límite de intentos por enlace + red (en memoria; suficiente para frenar adivinanzas en una demo).
const VENTANA_MS = 15 * 60 * 1000, MAX_INTENTOS = 8;
const intentos = new Map<string, number[]>();
function permitir(clave: string): boolean {
  const ahora = Date.now();
  const lista = (intentos.get(clave) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (lista.length >= MAX_INTENTOS) { intentos.set(clave, lista); return false; }
  lista.push(ahora);
  intentos.set(clave, lista);
  if (intentos.size > 5000) intentos.clear();
  return true;
}

/** Formulario del tablero: valida la contraseña y deja una cookie firmada en este dispositivo (~1 año). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const volver = (e?: string) => NextResponse.redirect(new URL(`/asistente/${token}${e ? `?e=${e}` : ""}`, req.url), 303);
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio) return new NextResponse("No encontrado", { status: 404 });
  if (!espacio.tablero_clave_hash) return volver();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "desconocida";
  if (!permitir(`${token.slice(0, 16)}:${ip}`)) return volver("limite");
  const form = await req.formData().catch(() => null);
  const clave = typeof form?.get("clave") === "string" ? String(form?.get("clave")) : "";
  if (!clave || !verificarClave(clave, espacio.tablero_clave_hash)) return volver("1");
  const firma = firmaAcceso(token, espacio.tablero_clave_hash);
  if (!firma) return volver("config");
  const res = volver();
  res.cookies.set(cookieTablero(token), firma, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: COOKIE_MAX_AGE });
  return res;
}
