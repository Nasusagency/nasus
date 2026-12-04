import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { borrarInteraccion, editarInteraccion } from "@/lib/crm/interacciones";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await editarInteraccion((await params).id, await req.json().catch(() => null));
  return r.ok ? NextResponse.json({ interaccion: r.data }) : NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return (await borrarInteraccion((await params).id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
