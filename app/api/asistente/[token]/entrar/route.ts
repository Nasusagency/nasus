import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { canjearAcceso, cookieSesion, SESION_SEGUNDOS } from "@/lib/asistente/sesion";

export const dynamic = "force-dynamic";

/** Canjea el enlace de un solo uso y deja la sesión de esa persona en este dispositivo. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const volver = (ruta: string) => NextResponse.redirect(new URL(ruta, req.url), 303);
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  // Con «no-referrer» el navegador manda «Origin: null» en un formulario propio: ahí decide Sec-Fetch-Site.
  const crudo = req.headers.get("origin");
  const origen = crudo === "null" && req.headers.get("sec-fetch-site") === "same-origin" ? null : crudo;
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const form = await req.formData().catch(() => null);
  const r = await canjearAcceso(espacio, form?.get("c")).catch((err) => { console.error("[asistente/entrar]", err instanceof Error ? err.message : "error"); return null; });
  if (!r) return volver(`/asistente/${token}?e=enlace`);
  // Destino de una lista cerrada: nunca una ruta que venga en el enlace.
  const res = volver(form?.get("a") === "membresia" ? `/asistente/${token}/ajustes#membresia` : `/asistente/${token}`);
  res.cookies.set(cookieSesion(token), r.cookie, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESION_SEGUNDOS });
  return res;
}
