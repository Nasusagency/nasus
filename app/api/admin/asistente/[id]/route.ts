import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import * as store from "@/lib/asistente/store";
import { cancelarSuscripcion } from "@/lib/asistente/suscripcion";

export const maxDuration = 30;
const PLANES = new Set(["basica", "pro", "promax"]);

/** Acciones del admin sobre un espacio de Nasus Assistant: activar plan, extender prueba o cerrarlo. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "id_invalido" }, { status: 400 });
  let body: { accion?: unknown; plan?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  try {
    if (body.accion === "activar") {
      const plan = typeof body.plan === "string" && PLANES.has(body.plan) ? (body.plan as "basica" | "pro" | "promax") : null;
      if (!plan) return NextResponse.json({ error: "plan_invalido" }, { status: 400 });
      await store.activarEspacio(id, plan);
    } else if (body.accion === "extender") {
      await store.extenderPrueba(id, 5);
    } else if (body.accion === "vencer") {
      const e = await store.getEspacio(id);
      if (e.mp_preapproval_id && e.mp_estado !== "cancelled") await cancelarSuscripcion(e.mp_preapproval_id).then(() => store.setMpEstadoEspacio(id, "cancelled")).catch(() => {});
      await store.marcarVencido(id);
    } else {
      return NextResponse.json({ error: "accion_invalida" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/asistente]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
