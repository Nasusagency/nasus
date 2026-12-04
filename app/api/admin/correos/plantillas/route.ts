import { NextRequest, NextResponse } from "next/server";
import { adminOAgente } from "@/lib/admin/agent-key";
import { guardarPlantillaCorreo, listarPlantillasCorreo, type PlantillaInputCorreo } from "@/lib/email/plantillas";

export async function GET(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ plantillas: await listarPlantillasCorreo() });
}

/** Crea una plantilla (siempre inactiva: se activa a propósito desde el panel). */
export async function POST(req: NextRequest) {
  if (!(await adminOAgente(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: PlantillaInputCorreo;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  const r = await guardarPlantillaCorreo(null, { slug: body.slug, nombre: body.nombre, categoria: body.categoria, asunto: body.asunto, cuerpo: body.cuerpo });
  return r.ok ? NextResponse.json(r.plantilla, { status: 201 }) : NextResponse.json({ error: "invalida", message: r.errores.join(" ") }, { status: r.status });
}
