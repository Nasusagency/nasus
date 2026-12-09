import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { cambiarEstado } from "@/lib/cotizaciones/store";

/** { accion: "aprobar" | "editar" } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { accion?: unknown };
  if (body.accion !== "aprobar" && body.accion !== "editar") return NextResponse.json({ error: "invalida" }, { status: 400 });
  const r = await cambiarEstado((await params).id, body.accion);
  return r.ok ? NextResponse.json(r.cotizacion) : NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
}
