import { NextRequest, NextResponse, after } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { asignarTranscripcion, descartarTranscripcion } from "@/lib/crm/bandeja";

export const maxDuration = 60;

/** { accion: "asignar", contactId, tipo: "reunion" | "llamada" } | { accion: "descartar" } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = (await params).id;
  const body = await req.json().catch(() => ({})) as { accion?: unknown; contactId?: unknown; tipo?: unknown };
  if (body.accion === "descartar") {
    return (await descartarTranscripcion(id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  if (body.accion !== "asignar" || typeof body.contactId !== "string") return NextResponse.json({ error: "invalida" }, { status: 400 });
  const r = await asignarTranscripcion(id, body.contactId, body.tipo === "llamada" ? "llamada" : "reunion");
  if (!r.ok) return NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
  after(r.procesar);
  return NextResponse.json({ ok: true, interaccionId: r.interaccionId });
}
