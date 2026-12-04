import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { revisarRespuestaCorreo } from "@/lib/cotizaciones/envio";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await revisarRespuestaCorreo((await params).id);
  return r.ok ? NextResponse.json(r) : NextResponse.json({ error: "correo", message: r.error }, { status: 400 });
}
