import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { adminOAgente } from "@/lib/admin/agent-key";
import { guardarPlantillaCorreo, type PlantillaInputCorreo } from "@/lib/email/plantillas";

/** Edita asunto y cuerpo (admin o agente). Activar o desactivar solo lo hace una sesión de admin:
 *  que un correo empiece a salir solo es una decisión de una persona. */
export async function PATCH(req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const quien = await adminOAgente(req);
  if (!quien) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { slug } = await context.params;
  let body: PlantillaInputCorreo;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_json" }, { status: 400 }); }
  if (body.activa !== undefined) {
    const cookie = req.cookies.get(ADMIN_COOKIE)?.value;
    if (!(cookie && await verifyAdminToken(cookie))) return NextResponse.json({ error: "solo_admin" }, { status: 403 });
  }
  const r = await guardarPlantillaCorreo(slug, { nombre: body.nombre, asunto: body.asunto, cuerpo: body.cuerpo, activa: body.activa });
  return r.ok ? NextResponse.json(r.plantilla) : NextResponse.json({ error: "invalida", message: r.errores.join(" ") }, { status: r.status });
}
