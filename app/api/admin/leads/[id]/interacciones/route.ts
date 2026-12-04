import { NextRequest, NextResponse, after } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { crearInteraccion, listarInteracciones, procesarInteraccion } from "@/lib/crm/interacciones";
import { convieneResumir } from "@/lib/crm/interacciones-core";

export const maxDuration = 60;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ interacciones: await listarInteracciones((await params).id) });
}

/** Registra una llamada o reunión; si hay notas suficientes, la IA la resume después de responder. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const r = await crearInteraccion((await params).id, body);
  if (!r.ok) return NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
  const resumira = convieneResumir(r.data);
  if (resumira) after(() => procesarInteraccion(r.data.id));
  return NextResponse.json({ interaccion: r.data, resumiendo: resumira }, { status: 201 });
}
