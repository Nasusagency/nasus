import { NextRequest, NextResponse } from "next/server";
import { adminOAgente } from "@/lib/admin/agent-key";
import { borrarPlantilla, PlantillaError } from "@/lib/whatsapp/templates";

export async function DELETE(req: NextRequest, context: { params: Promise<{ name: string }> }) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { name } = await context.params;
  try {
    await borrarPlantilla(name);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof PlantillaError) return NextResponse.json({ error: err.code, message: err.message }, { status: err.status });
    console.error("[plantillas]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "plantillas_failed" }, { status: 500 });
  }
}
