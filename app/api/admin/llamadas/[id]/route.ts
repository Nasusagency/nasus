import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { contestarLlamada, obtenerLlamada, terminarLlamada } from "@/lib/whatsapp/llamadas";
import type { Llamada } from "@/lib/whatsapp/llamadas-core";

export const dynamic = "force-dynamic";

/** Solo lo que el navegador necesita: estado y el SDP de Meta (respuesta si es saliente, oferta si es entrante). */
function vista(l: Llamada) {
  return {
    id: l.id, direccion: l.direccion, estado: l.estado, contact_id: l.contact_id,
    sdp: l.direccion === "saliente" ? l.sdp_respuesta : l.sdp_oferta,
    conectada_at: l.conectada_at, duracion_seg: l.duracion_seg, interaccion_id: l.interaccion_id,
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const l = await obtenerLlamada((await params).id);
  return l ? NextResponse.json(vista(l), { headers: { "cache-control": "no-store" } }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

/** { accion: "preaceptar" | "aceptar", sdp, transcribir } para entrantes; { accion: "terminar" } cuelga o rechaza. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id;
  const b = await req.json().catch(() => null) as { accion?: unknown; sdp?: unknown; transcribir?: unknown } | null;
  const r = b?.accion === "terminar"
    ? await terminarLlamada(id)
    : b?.accion === "preaceptar" || b?.accion === "aceptar"
      ? await contestarLlamada(id, b.accion, b.sdp, b.transcribir !== false)
      : { ok: false as const, status: 400, error: "Acción inválida." };
  return r.ok ? NextResponse.json(vista(r.data)) : NextResponse.json({ error: "fallo", message: r.error }, { status: r.status });
}
