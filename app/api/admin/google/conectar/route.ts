import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { nuevoEstado, urlConsentimiento } from "@/lib/google/meet";

/** Manda al admin al consentimiento de Google (Meet + Calendar, solo lectura). */
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.redirect(new URL("/admin/login", req.url));
  const { nonce, state } = nuevoEstado();
  const url = urlConsentimiento(state);
  if (!url) return NextResponse.redirect(new URL("/admin/transcripciones?google=sin_credenciales", req.url));
  const res = NextResponse.redirect(url);
  res.cookies.set("nasus_google_state", nonce, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/admin/google", maxAge: 600 });
  return res;
}
