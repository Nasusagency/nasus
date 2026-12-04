import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { cerrarCotizacion } from "@/lib/cotizaciones/envio";

/** { resultado: "aceptada" | "rechazada", opcion?: "A" | "B" | "C" } */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = await req.json().catch(() => ({})) as { resultado?: unknown; opcion?: unknown };
  if (body.resultado !== "aceptada" && body.resultado !== "rechazada") return NextResponse.json({ error: "invalida" }, { status: 400 });
  const r = await cerrarCotizacion((await params).id, body.resultado, typeof body.opcion === "string" ? body.opcion : undefined);
  return r.ok ? NextResponse.json(r.cotizacion) : NextResponse.json({ error: "invalida", message: r.error }, { status: r.status });
}
