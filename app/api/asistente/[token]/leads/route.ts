import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede, puedeVer } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { ASUNTO_MAX, CUERPO_MAX, esEstadoLead } from "@/lib/asistente/leads";
import { EMAIL_RE } from "@/lib/email/core";
import { cambiarEstadoLead, enviarCampana, enviarCorreoLead, formClave, guardarCorreoRespuesta } from "@/lib/asistente/leads-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const esId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);
const texto = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

/**
 * Leads y correos desde el tablero. Sesión de la persona (o contraseña del dueño), mismo origen.
 * El soporte de Nasus solo mira. Formulario, correo de respuesta y campañas: dueño o encargado.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  if (!/^[0-9a-f]{64}$/.test(token)) return new NextResponse(null, { status: 404 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien) return new NextResponse(null, { status: 401 });
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte" }, { status: 403 });
  if (!moduloActivo(espacio.plan, espacio.modulos, "leads") || !puedeVer(quien.rol, "leads")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  const correos = moduloActivo(espacio.plan, espacio.modulos, "correos");
  const admin = puede(quien.rol, "modulos");

  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  try {
    switch (b.accion) {
      case "estado":
        if (!esId(b.lead) || !esEstadoLead(b.estado)) break;
        return NextResponse.json({ ok: await cambiarEstadoLead(espacio.id, b.lead, b.estado) });
      case "formulario":
        if (!admin) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
        return NextResponse.json({ ok: true, clave: await formClave(espacio.id, b.rotar === true) });
      case "correo_respuesta": {
        if (!admin || !correos) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
        const c = texto(b.correo, 254).toLowerCase();
        if (c && !EMAIL_RE.test(c)) break;
        await guardarCorreoRespuesta(espacio.id, c || null);
        return NextResponse.json({ ok: true });
      }
      case "responder": {
        if (!correos) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
        const asunto = texto(b.asunto, ASUNTO_MAX), cuerpo = texto(b.cuerpo, CUERPO_MAX);
        if (!esId(b.lead) || !asunto || !cuerpo) break;
        const idem = texto(b.idem, 64) || crypto.randomUUID();
        const r = await enviarCorreoLead({ espacio, leadId: b.lead, asunto, cuerpo, tipo: "respuesta", idem: `r:${idem}` });
        if (r === "enviado") await cambiarEstadoLead(espacio.id, b.lead, "contactado").catch(() => null);
        return NextResponse.json({ resultado: r }, { status: r === "enviado" ? 200 : 422 });
      }
      case "campana": {
        if (!admin || !correos) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
        const asunto = texto(b.asunto, ASUNTO_MAX), cuerpo = texto(b.cuerpo, CUERPO_MAX);
        if (!asunto || !cuerpo) break;
        return NextResponse.json(await enviarCampana(espacio, asunto, cuerpo));
      }
    }
    return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
  } catch (err) {
    console.error("[asistente/leads]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
