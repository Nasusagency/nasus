import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { canjearCodigo, estadoValido } from "@/lib/google/meet";

/** Regreso del consentimiento: guarda el refresh token en Supabase Vault. */
export async function GET(req: NextRequest) {
  const volver = (estado: string) => {
    const res = NextResponse.redirect(new URL(`/admin/transcripciones?google=${estado}`, req.url));
    res.cookies.delete({ name: "nasus_google_state", path: "/api/admin/google" });
    return res;
  };
  if (!(await isAdminRequest(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return volver("cancelado");
  if (!estadoValido(p.get("state"), req.cookies.get("nasus_google_state")?.value)) return volver("estado_invalido");
  const code = p.get("code");
  if (!code) return volver("sin_codigo");
  return volver((await canjearCodigo(code)) ? "ok" : "fallo");
}
