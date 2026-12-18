import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { validarNueva, validarResultado } from "@/lib/guia/pruebas";
import { anotarPrueba, iniciarPrueba, terminarPrueba } from "@/lib/guia/pruebas-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pruebas controladas del Laberinto. POST {accion: iniciar|terminar|anotar}. Solo admin (404) y mismo origen. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const origen = req.headers.get("origin");
  let mismo = false;
  try { mismo = !!origen && new URL(origen).host === new URL(req.url).host; } catch { mismo = false; }
  if (!mismo) return NextResponse.json({ error: "origen" }, { status: 403 });
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!b) return NextResponse.json({ error: "cuerpo" }, { status: 400 });

  if (b.accion === "iniciar") {
    const v = validarNueva(b);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    const id = await iniciarPrueba({ asistente: v.asistente, intencion: v.intencion, guion: v.guion });
    return id ? NextResponse.json({ id }) : NextResponse.json({ error: "guardar" }, { status: 500 });
  }
  const id = Number(b.id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "id" }, { status: 400 });
  if (b.accion === "terminar") return NextResponse.json({ ok: await terminarPrueba(id) });
  if (b.accion === "anotar") {
    const resultado = validarResultado(b.resultado);
    if (resultado === undefined) return NextResponse.json({ error: "resultado" }, { status: 400 });
    const notas = typeof b.notas === "string" ? b.notas.trim().slice(0, 1000) || null : undefined;
    return NextResponse.json({ ok: await anotarPrueba(id, notas === undefined ? { resultado } : { resultado, notas }) });
  }
  return NextResponse.json({ error: "accion" }, { status: 400 });
}
