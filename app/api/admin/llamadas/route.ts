import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { entrantesPendientes, iniciarLlamada } from "@/lib/whatsapp/llamadas";

export const dynamic = "force-dynamic";

/** Llamadas entrantes que siguen timbrando (el panel pregunta cada pocos segundos). */
export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ entrantes: await entrantesPendientes() }, { headers: { "cache-control": "no-store" } });
}

/** Llamada saliente por WhatsApp: { contactId, sdp (oferta WebRTC), transcribir }. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => null) as { contactId?: unknown; sdp?: unknown; transcribir?: unknown } | null;
  const r = await iniciarLlamada({ contactId: String(b?.contactId ?? ""), sdp: b?.sdp, transcribir: b?.transcribir !== false });
  return r.ok ? NextResponse.json({ id: r.data.id, estado: r.data.estado }) : NextResponse.json({ error: "fallo", message: r.error }, { status: r.status });
}
