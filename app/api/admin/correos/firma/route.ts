import { NextRequest, NextResponse } from "next/server";
import { adminOAgente } from "@/lib/admin/agent-key";
import { createServiceClient } from "@/lib/supabase/service";
import { FIRMA_MAX } from "@/lib/email/core";
import { obtenerFirma } from "@/lib/email/send";

export async function GET(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ firma: await obtenerFirma() });
}

/** Cambia la firma de todos los correos. Vacía = sin firma. */
export async function PUT(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { firma?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (typeof body.firma !== "string") return NextResponse.json({ error: "invalida", message: "Falta la firma." }, { status: 400 });
  const firma = body.firma.replace(/\r\n/g, "\n").trim();
  if (firma.length > FIRMA_MAX) return NextResponse.json({ error: "invalida", message: `La firma pasa de ${FIRMA_MAX} caracteres.` }, { status: 400 });
  const db = createServiceClient();
  if (!db) return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  const { error } = await db.from("email_ajustes").upsert({ clave: "firma", valor: firma, updated_at: new Date().toISOString() });
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({ firma });
}
