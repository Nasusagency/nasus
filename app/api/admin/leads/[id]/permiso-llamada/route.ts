import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { pedirPermisoLlamada } from "@/lib/whatsapp/llamadas";

/** Manda al contacto el mensaje de Meta para que acepte llamadas del 1602. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await pedirPermisoLlamada((await params).id);
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "fallo", message: r.error }, { status: r.status });
}
