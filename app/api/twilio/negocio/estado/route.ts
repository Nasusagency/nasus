import type { NextRequest } from "next/server";
import { parametrosTwilio, xmlTwilio } from "@/lib/telefono/parametros";
import { aplicarEstado, tokenEstadoValido } from "@/lib/asistente/telefono-store";

export const dynamic = "force-dynamic";

/** Avance de una llamada saliente de un negocio. Exige nuestro HMAC y la firma de Twilio con el token de ese negocio; si no, 404. */
export async function POST(req: NextRequest) {
  const u = new URL(req.url), id = u.searchParams.get("id") ?? "", p = u.searchParams.get("p");
  if ((p !== "admin" && p !== "lead") || !tokenEstadoValido(id, u.searchParams.get("t") ?? "")) return new Response(null, { status: 404 });
  const datos = await parametrosTwilio(req);
  if (!datos) return new Response(null, { status: 400 });
  try {
    return (await aplicarEstado(id, p, `${u.pathname}${u.search}`, datos, req.headers.get("x-twilio-signature"))) ? xmlTwilio("<Response/>") : new Response(null, { status: 404 });
  } catch (err) {
    console.error("[twilio/negocio]", err instanceof Error ? err.message : "error");
    return new Response(null, { status: 500 });
  }
}
