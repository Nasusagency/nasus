import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { canjearCodigo, estadoValido } from "@/lib/google/meet";
import { canjearCodigoSc } from "@/lib/google/search-console";

/** Regreso del consentimiento (Meet o Search Console, según la firma del `state`): guarda el refresh token en Vault. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const cookie = req.cookies.get("nasus_google_state")?.value;
  const buscador = estadoValido(p.get("state"), cookie, "google-sc");
  const volver = (estado: string) => {
    const res = NextResponse.redirect(new URL(`${buscador ? "/admin/buscador" : "/admin/transcripciones"}?google=${estado}`, req.url));
    res.cookies.delete({ name: "nasus_google_state", path: "/api/admin/google" });
    return res;
  };
  if (!(await isAdminRequest(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (p.get("error")) return volver("cancelado");
  if (!buscador && !estadoValido(p.get("state"), cookie)) return volver("estado_invalido");
  const code = p.get("code");
  if (!code) return volver("sin_codigo");
  return volver((await (buscador ? canjearCodigoSc(code) : canjearCodigo(code))) ? "ok" : "fallo");
}
