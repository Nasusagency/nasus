import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { nuevoEstado, urlConsentimiento } from "@/lib/google/meet";
import { urlConsentimientoSc } from "@/lib/google/search-console";

/** Manda al admin al consentimiento de Google: Meet + Calendar, o Search Console con `?para=buscador`. */
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  const buscador = req.nextUrl.searchParams.get("para") === "buscador";
  const { nonce, state } = nuevoEstado(buscador ? "google-sc" : undefined);
  const url = buscador ? urlConsentimientoSc(state) : urlConsentimiento(state);
  if (!url) return NextResponse.redirect(new URL(`${buscador ? "/admin/buscador" : "/admin/transcripciones"}?google=sin_credenciales`, req.url));
  const res = NextResponse.redirect(url);
  res.cookies.set("nasus_google_state", nonce, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/google", maxAge: 600 });
  return res;
}
