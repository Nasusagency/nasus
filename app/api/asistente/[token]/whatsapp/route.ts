import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede, puedeVer } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esContacto, limpiarRespuesta } from "@/lib/asistente/whatsapp-propio";
import { ajustarIa, conectar, desconectar, pausarContacto, reanudarContacto, responder, whatsappPropioListo } from "@/lib/asistente/whatsapp-propio-store";
import { PAUSA_MANUAL_MS, limpiarInstrucciones } from "@/lib/asistente/whatsapp-ia";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Tu propio número de WhatsApp (Pro), desde el tablero. Exige: sesión de la persona (o contraseña del dueño; el soporte
 * de Nasus no responde por el negocio), cookie SameSite=Lax, mismo origen, módulo encendido y espacio vigente.
 * Conectar y desconectar: dueño o encargado. Errores solo con código.
 */
const id = (v: unknown) => (typeof v === "string" && /^\d{5,25}$/.test(v) ? v : null);

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  const quien = await accesoApi(token, espacio);
  if (!quien || quien.via === "soporte") return new NextResponse(null, { status: 401 });
  if (!puedeVer(quien.rol, "whatsapp")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  if (!moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio") || espacio.estado === "vencido") return NextResponse.json({ error: "no_incluido" }, { status: 403 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  try {
    if ((body?.accion === "conectar" || body?.accion === "desconectar" || body?.accion === "ia") && !puede(quien.rol, "whatsapp_conectar")) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
    if (body?.accion === "conectar") {
      if (!whatsappPropioListo()) return NextResponse.json({ error: "no_disponible" }, { status: 503 });
      const code = typeof body.code === "string" && /^[\w.-]{10,2000}$/.test(body.code) ? body.code : null;
      const wabaId = id(body.waba_id), phoneNumberId = id(body.phone_number_id);
      if (!code || !wabaId || !phoneNumberId) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const error = await conectar(espacio.id, { code, wabaId, phoneNumberId });
      return NextResponse.json({ ok: !error, error }, { status: error ? 400 : 200 });
    }
    if (body?.accion === "responder") {
      const texto = limpiarRespuesta(body.texto);
      if (!esContacto(body.contacto) || !texto) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const error = await responder(espacio.id, body.contacto, texto);
      return NextResponse.json({ ok: !error, error }, { status: error ? 400 : 200 });
    }
    // Fase 2: el asistente contesta a tus clientes. Encender y lo que debe saber: dueño o encargado.
    if (body?.accion === "ia") {
      if (typeof body.activa !== "boolean" || typeof body.precios !== "boolean") return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      await ajustarIa(espacio.id, { activa: body.activa, instrucciones: limpiarInstrucciones(body.instrucciones), precios: body.precios });
      return NextResponse.json({ ok: true });
    }
    // Pausar o devolver la IA en una conversación: cualquiera que atiende la bandeja.
    if (body?.accion === "pausar_ia" || body?.accion === "reanudar_ia") {
      if (!esContacto(body.contacto)) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      if (body.accion === "pausar_ia") await pausarContacto(espacio.id, body.contacto, PAUSA_MANUAL_MS, "manual");
      else await reanudarContacto(espacio.id, body.contacto);
      return NextResponse.json({ ok: true });
    }
    if (body?.accion === "desconectar") {
      await desconectar(espacio.id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "accion_invalida" }, { status: 400 });
  } catch (err) {
    console.error("[asistente/wa] api", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
