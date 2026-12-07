import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import * as store from "@/lib/asistente/store";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esContacto, limpiarRespuesta } from "@/lib/asistente/whatsapp-propio";
import { conectar, desconectar, responder, whatsappPropioListo } from "@/lib/asistente/whatsapp-propio-store";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Tu propio número de WhatsApp (Pro), desde el tablero. Exige: tablero protegido con CONTRASEÑA (cookie firmada,
 * SameSite=Lax), petición del mismo origen, módulo encendido y espacio vigente. Errores solo con código.
 */
const id = (v: unknown) => (typeof v === "string" && /^\d{5,25}$/.test(v) ? v : null);

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return new NextResponse(null, { status: 404 });
  if (!espacio.tablero_clave_hash) return NextResponse.json({ error: "sin_contrasena" }, { status: 403 });
  if (!accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) return new NextResponse(null, { status: 401 });
  if (!moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio") || espacio.estado === "vencido") return NextResponse.json({ error: "no_incluido" }, { status: 403 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  try {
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
