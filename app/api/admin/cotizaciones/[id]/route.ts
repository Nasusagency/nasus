import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { guardarCotizacion, obtenerCotizacion } from "@/lib/cotizaciones/store";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const cot = await obtenerCotizacion((await params).id);
  return cot ? NextResponse.json(cot) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

/** Guarda el borrador: { cliente?, contenido?, vigencia_dias?, iva_pct?, contexto? } */
export async function PATCH(req: NextRequest, { params }: Ctx) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const r = await guardarCotizacion((await params).id, body);
  return r.ok ? NextResponse.json(r.cotizacion) : NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
}
