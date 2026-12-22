import type { NextRequest } from "next/server";
import { parametrosTwilio, xmlTwilio } from "@/lib/telefono/parametros";
import { atenderEntrante, tokenEntranteValido } from "@/lib/asistente/telefono-store";

export const dynamic = "force-dynamic";

/** Llaman al número de Twilio de un negocio: suena en el celular que eligió el dueño. Mismas dos firmas que `estado`. */
export async function POST(req: NextRequest) {
  const u = new URL(req.url), e = u.searchParams.get("e") ?? "";
  if (!tokenEntranteValido(e, u.searchParams.get("t") ?? "")) return new Response(null, { status: 404 });
  const datos = await parametrosTwilio(req);
  if (!datos) return new Response(null, { status: 400 });
  try {
    const twiml = await atenderEntrante(e, `${u.pathname}${u.search}`, datos, req.headers.get("x-twilio-signature"), u.searchParams.get("fin") === "1");
    return twiml ? xmlTwilio(twiml) : new Response(null, { status: 404 });
  } catch (err) {
    console.error("[twilio/negocio]", err instanceof Error ? err.message : "error");
    return new Response(null, { status: 500 });
  }
}
