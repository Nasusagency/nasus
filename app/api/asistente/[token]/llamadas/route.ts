import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { puede, puedeVer } from "@/lib/asistente/roles";
import { moduloActivo } from "@/lib/asistente/modulos";
import { esContacto } from "@/lib/asistente/whatsapp-propio";
import {
  activarLlamadas, contestar, desactivarLlamadas, iniciar, obtener, pedirPermiso, pendientes, terminar, type LlamadaNegocio,
} from "@/lib/asistente/llamadas-negocio";

export const maxDuration = 30;
export const dynamic = "force-dynamic";

/**
 * Llamadas con el WhatsApp del negocio, desde el tablero. Sesión de la persona (el soporte de Nasus no llama ni contesta
 * por el negocio), mismo origen, módulo «whatsapp_propio» y espacio vigente. Activar o apagar: dueño o encargado.
 * Llamar y contestar: quien ve la bandeja. Nunca se devuelve la oferta SDP de una saliente ni datos de otro espacio.
 */
async function abrir(req: NextRequest, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { r: new NextResponse(null, { status: 404 }) };
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { r: new NextResponse(null, { status: 404 }) };
  const quien = await accesoApi(token, espacio);
  if (!quien || quien.via === "soporte") return { r: new NextResponse(null, { status: 401 }) };
  if (!puedeVer(quien.rol, "whatsapp")) return { r: NextResponse.json({ error: "sin_permiso" }, { status: 403 }) };
  if (!moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio") || espacio.estado === "vencido") return { r: NextResponse.json({ error: "no_incluido" }, { status: 403 }) };
  return { espacio, quien };
}

const vista = (l: LlamadaNegocio) => ({
  id: l.id, direccion: l.direccion, estado: l.estado, contacto: l.contacto,
  // Entrante: la oferta de Meta para contestar. Saliente: la respuesta de Meta para conectar el audio.
  sdp: l.direccion === "entrante" ? l.sdp_oferta : l.sdp_respuesta,
});

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir(req, (await params).token);
  if ("r" in a) return a.r;
  const id = req.nextUrl.searchParams.get("id");
  try {
    if (id) {
      const l = await obtener(a.espacio.id, id);
      return l ? NextResponse.json(vista(l), { headers: { "cache-control": "no-store" } }) : NextResponse.json({ message: "No encontré la llamada." }, { status: 404 });
    }
    return NextResponse.json({ entrantes: await pendientes(a.espacio.id) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    console.error("[asistente/llamadas] get", err instanceof Error ? err.message : "error");
    return NextResponse.json({ message: "fallo" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const origen = req.headers.get("origin");
  if (origen && origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")) return new NextResponse(null, { status: 403 });
  const a = await abrir(req, (await params).token);
  if ("r" in a) return a.r;
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const id = typeof b?.id === "string" ? b.id : "";
  try {
    if (b?.accion === "activar" || b?.accion === "desactivar") {
      if (!puede(a.quien.rol, "whatsapp_conectar")) return NextResponse.json({ message: "Solo el dueño o un encargado." }, { status: 403 });
      const r = b.accion === "activar" ? await activarLlamadas(a.espacio.id) : await desactivarLlamadas(a.espacio.id);
      return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: r.error }, { status: r.status });
    }
    if (b?.accion === "permiso") {
      if (!esContacto(b.contacto)) return NextResponse.json({ message: "Datos inválidos." }, { status: 400 });
      const r = await pedirPermiso(a.espacio.id, b.contacto, a.espacio.nombre);
      return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ message: r.error }, { status: r.status });
    }
    const r = b?.accion === "llamar" && esContacto(b.contacto) ? await iniciar(a.espacio.id, b.contacto, b.sdp, a.quien.miembroId ?? null)
      : b?.accion === "preaceptar" || b?.accion === "aceptar" ? await contestar(a.espacio.id, id, b.accion, b.sdp)
      : b?.accion === "terminar" ? await terminar(a.espacio.id, id)
      : null;
    if (!r) return NextResponse.json({ message: "Acción inválida." }, { status: 400 });
    return r.ok ? NextResponse.json(vista(r.data)) : NextResponse.json({ message: r.error }, { status: r.status });
  } catch (err) {
    console.error("[asistente/llamadas] post", err instanceof Error ? err.message : "error");
    return NextResponse.json({ message: "No se pudo. Intenta de nuevo." }, { status: 500 });
  }
}
