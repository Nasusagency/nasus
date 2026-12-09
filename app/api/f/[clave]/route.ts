import { NextRequest, NextResponse } from "next/server";
import { esFormClave, dominioDe, limpiarLead } from "@/lib/asistente/leads";
import { avisarLeadNuevo, espacioPorFormClave, espacioRecibe, guardarLead, hashIp, siteUrl } from "@/lib/asistente/leads-store";

export const dynamic = "force-dynamic";

/**
 * Formulario público del negocio (módulo «leads»). Acepta un <form> HTML normal (redirige a la página de
 * gracias) o JSON con fetch desde cualquier dominio (CORS abierto: no usa cookies). Todo lo que llega es
 * dato no confiable: se limpia, se limita por IP y por negocio, y nunca se escribe en consola.
 */
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" };

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const esJson = (req.headers.get("content-type") ?? "").includes("application/json");
  const responder = (ok: boolean, motivo?: string) => esJson
    ? NextResponse.json(ok ? { ok: true } : { ok: false, error: motivo }, { status: ok ? 200 : motivo === "limite" ? 429 : 400, headers: CORS })
    : NextResponse.redirect(`${siteUrl()}/f/${esFormClave(clave) ? clave : "x"}?${ok ? "listo=1" : `error=${motivo ?? "1"}`}`, 303);
  if (!esFormClave(clave)) return responder(false, "no_existe");
  if (Number(req.headers.get("content-length") ?? 0) > 16_000) return responder(false, "muy_grande");

  let raw: Record<string, unknown> = {};
  try {
    if (esJson) raw = (await req.json()) as Record<string, unknown>;
    else raw = Object.fromEntries((await req.formData()).entries());
  } catch { return responder(false, "datos_invalidos"); }
  if (!raw || typeof raw !== "object") return responder(false, "datos_invalidos");

  const limpio = limpiarLead(raw);
  if (!limpio.ok) return limpio.motivo === "bot" ? responder(true) : responder(false, limpio.motivo);
  try {
    const espacio = await espacioPorFormClave(clave);
    if (!espacio || !espacioRecibe(espacio)) return responder(false, "no_existe");
    const ip = req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const referer = req.headers.get("referer");
    const propia = referer?.startsWith(`${siteUrl()}/f/`);
    const r = await guardarLead(espacio, limpio.lead, propia ? "enlace" : "formulario", propia ? null : dominioDe(referer ?? req.headers.get("origin")), hashIp(ip));
    if (r === "limite") return responder(false, "limite");
    await avisarLeadNuevo(espacio);
    return responder(true);
  } catch (err) {
    console.error("[asistente/form]", err instanceof Error ? err.message : "error");
    return responder(false, "fallo");
  }
}
