import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import * as store from "@/lib/asistente/store";
import { cancelarSuscripcion } from "@/lib/asistente/suscripcion";
import { conectarCuentas } from "@/lib/asistente/anuncios-sync";
import { limpiarCuentaGoogle, limpiarCuentaMeta } from "@/lib/asistente/anuncios";
import { retirarArticulo } from "@/lib/asistente/articulos-store";
import { esServicioId } from "@/lib/asistente/conexiones";
import { resolver } from "@/lib/asistente/conexiones-store";

export const maxDuration = 60;
const PLANES = new Set(["basica", "pro", "promax"]);

/** Acciones del admin sobre un espacio de Nasus Assistant: activar plan, extender prueba o cerrarlo. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "id_invalido" }, { status: 400 });
  let body: { accion?: unknown; plan?: unknown; meta?: unknown; google?: unknown; articulo?: unknown; servicio?: unknown; estado?: unknown; motivo?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  try {
    if (body.accion === "activar") {
      const plan = typeof body.plan === "string" && PLANES.has(body.plan) ? (body.plan as "basica" | "pro" | "promax") : null;
      if (!plan) return NextResponse.json({ error: "plan_invalido" }, { status: 400 });
      await store.activarEspacio(id, plan);
    } else if (body.accion === "plan") {
      const plan = typeof body.plan === "string" && PLANES.has(body.plan) ? (body.plan as "basica" | "pro" | "promax") : null;
      if (!plan) return NextResponse.json({ error: "plan_invalido" }, { status: 400 });
      await store.cambiarPlan(id, plan);
    } else if (body.accion === "extender") {
      await store.extenderPrueba(id, 5);
    } else if (body.accion === "vencer") {
      const e = await store.getEspacio(id);
      if (e.mp_preapproval_id && e.mp_estado !== "cancelled") await cancelarSuscripcion(e.mp_preapproval_id, e.pago_proveedor).then((ok) => ok ? store.setMpEstadoEspacio(id, "cancelled") : undefined).catch(() => {});
      await store.marcarVencido(id);
    } else if (body.accion === "anuncios") {
      // Alta manual: el cliente ya compartió su cuenta de Meta con el Business Manager de Nasus
      // y vinculó su Google Ads a la cuenta de administrador.
      const meta = limpiarCuentaMeta(body.meta), google = limpiarCuentaGoogle(body.google);
      if (meta === undefined || google === undefined) return NextResponse.json({ error: "cuenta_invalida" }, { status: 400 });
      const r = await conectarCuentas(id, { meta, google });
      // Las solicitudes del cliente quedan atendidas al guardar su cuenta.
      if (meta) await resolver(id, "meta_ads", "atendida", null).catch(() => null);
      if (google) await resolver(id, "google_ads", "atendida", null).catch(() => null);
      return NextResponse.json({ ok: true, filas: r.filas, error: r.error });
    } else if (body.accion === "conexion") {
      if (!esServicioId(body.servicio) || (body.estado !== "atendida" && body.estado !== "rechazada")) return NextResponse.json({ error: "datos_invalidos" }, { status: 400 });
      const motivo = typeof body.motivo === "string" ? body.motivo.replace(/\s+/g, " ").trim().slice(0, 200) || null : null;
      await resolver(id, body.servicio, body.estado, body.estado === "rechazada" ? motivo : null);
    } else if (body.accion === "retirar_articulo") {
      const articulo = typeof body.articulo === "string" && /^[0-9a-f-]{36}$/.test(body.articulo) ? body.articulo : null;
      if (!articulo) return NextResponse.json({ error: "articulo_invalido" }, { status: 400 });
      await retirarArticulo(id, articulo);
    } else {
      return NextResponse.json({ error: "accion_invalida" }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/asistente]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}
