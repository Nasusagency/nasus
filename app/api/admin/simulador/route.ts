import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { mismoOrigen } from "@/lib/simulador/flujo";
import { correrOferta } from "@/lib/simulador/revision-store";
import { iniciarPrueba, pasoPrueba } from "@/lib/simulador/prueba-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Revisión rápida y prueba de acierto del simulador. POST {accion: revisar | iniciar | paso, id}. Solo admin (404) y mismo origen. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!mismoOrigen(req)) return NextResponse.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as { accion?: unknown; id?: unknown } | null;
  try {
    if (b?.accion === "iniciar") {
      const id = await iniciarPrueba();
      return id ? NextResponse.json({ id }) : NextResponse.json({ error: "base" }, { status: 500 });
    }
    if (b?.accion === "revisar" && typeof b.id === "string") return NextResponse.json(await correrOferta(b.id.slice(0, 40)));
    if (b?.accion === "paso" && typeof b.id === "string" && /^[0-9a-f-]{36}$/.test(b.id)) return NextResponse.json(await pasoPrueba(b.id));
    return NextResponse.json({ error: "accion" }, { status: 400 });
  } catch (err) {
    console.error("[simulador/prueba]", err instanceof Error ? err.message.slice(0, 40) : "error");
    return NextResponse.json({ error: "base" }, { status: 500 });
  }
}
