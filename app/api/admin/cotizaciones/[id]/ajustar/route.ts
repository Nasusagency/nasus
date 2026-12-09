import { after, NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { generarContenido, prepararAjuste } from "@/lib/cotizaciones/store";

export const maxDuration = 300;

/** Pide a Claude rehacer el borrador. { instruccion?: string } — vacía = redactar de nuevo desde el contexto. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({})) as { instruccion?: unknown };
  const instruccion = typeof body.instruccion === "string" ? body.instruccion.trim().slice(0, 2000) : "";
  if (!(await prepararAjuste(id))) return NextResponse.json({ error: "invalida", message: "Solo se ajusta un borrador." }, { status: 409 });
  after(() => generarContenido(id, instruccion || undefined));
  return NextResponse.json({ ok: true }, { status: 202 });
}
