import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { procesarInteraccion } from "@/lib/crm/interacciones";

export const maxDuration = 60;

/** Vuelve a pedir el resumen (espera la respuesta; el panel recarga al terminar). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await procesarInteraccion((await params).id);
  return NextResponse.json({ ok: true });
}
