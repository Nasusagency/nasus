import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { mismoOrigen } from "@/lib/simulador/flujo";
import { POR_LOTE, esEstatus } from "@/lib/prospectos/core";
import { cambiarProspecto, importarProspectos, pasarALead } from "@/lib/prospectos/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Prospectos. POST {accion: importar | cambiar | lead}. Solo admin (404) y mismo origen. */
export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!mismoOrigen(req)) return no("origen", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  try {
    if (b?.accion === "importar") {
      if (!Array.isArray(b.filas) || !b.filas.length || b.filas.length > POR_LOTE) return no("filas", 400);
      return NextResponse.json(await importarProspectos(b.filas));
    }
    if (typeof b?.id !== "string" || !/^[0-9a-f-]{36}$/.test(b.id)) return no("id", 400);
    if (b.accion === "cambiar") {
      const nota = typeof b.nota === "string" ? b.nota.trim().slice(0, 500) || null : undefined;
      if (b.estatus !== undefined && !esEstatus(b.estatus)) return no("estatus", 400);
      if (b.estatus === undefined && nota === undefined) return no("nada", 400);
      return (await cambiarProspecto(b.id, { ...(esEstatus(b.estatus) ? { estatus: b.estatus } : {}), ...(nota !== undefined ? { nota } : {}) })) ? NextResponse.json({ ok: true }) : no("base", 500);
    }
    if (b.accion === "lead") {
      const r = await pasarALead(b.id, typeof b.telefono === "string" ? b.telefono.slice(0, 30) : null, "admin");
      return r.ok ? NextResponse.json(r) : no(r.error, r.error === "base" ? 500 : 400);
    }
    return no("accion", 400);
  } catch (err) {
    console.error("[prospectos]", err instanceof Error ? err.message.slice(0, 40) : "error");
    return no("base", 500);
  }
}
