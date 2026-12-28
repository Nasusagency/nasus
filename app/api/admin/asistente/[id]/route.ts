import { NextResponse, type NextRequest } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import * as store from "@/lib/asistente/store";
import { cancelarSuscripcion } from "@/lib/asistente/suscripcion";
import { conectarCuentas } from "@/lib/asistente/anuncios-sync";
import { limpiarCuentaGoogle, limpiarCuentaMeta } from "@/lib/asistente/anuncios";
import { retirarArticulo } from "@/lib/asistente/articulos-store";
import { esServicioId } from "@/lib/asistente/conexiones";
import { limpiarAjustes, limpiarClaveFacturama, limpiarUsuarioFacturama, mensajeFactura } from "@/lib/asistente/factura-venta";
import { conectarFacturama } from "@/lib/asistente/facturas-store";
import { limpiarSid, limpiarToken, mensajeTelefono } from "@/lib/asistente/telefono";
import { conectarTelefono } from "@/lib/asistente/telefono-store";
import { aE164 } from "@/lib/telefono/twilio-core";
import { resolver, solicitudesDe } from "@/lib/asistente/conexiones-store";

export const maxDuration = 60;
const PLANES = new Set(["basica", "pro", "promax"]);

/** Acciones del admin sobre un espacio de Nasus Assistant: activar plan, extender prueba o cerrarlo. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "id_invalido" }, { status: 400 });
  let body: { usuario?: unknown; clave?: unknown; iva?: unknown; produccion?: unknown; numero?: unknown;  accion?: unknown; plan?: unknown; meta?: unknown; google?: unknown; articulo?: unknown; servicio?: unknown; estado?: unknown; motivo?: unknown };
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
      // Si no se pudo cancelar su suscripción no se cierra: quedaría cobrando sin servicio.
      if (e.mp_preapproval_id && e.mp_estado !== "cancelled" && !(await cancelarSuscripcion(e.mp_preapproval_id, e.pago_proveedor).catch(() => false))) return NextResponse.json({ error: "no_se_cancelo", message: "No pude cancelar su suscripción. Inténtalo de nuevo o cancélala en el proveedor." }, { status: 502 });
      await store.terminarYa(id);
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
    } else if (body.accion === "conectar_facturama" || body.accion === "conectar_twilio") {
      // Solo si el negocio lo pidió desde su tablero y sigue abierto: su cuenta nunca se conecta sin que lo pida.
      const servicio = body.accion === "conectar_facturama" ? "facturacion" as const : "telefono" as const;
      const pide = (await solicitudesDe(id)).some((x) => x.servicio === servicio && x.estado === "solicitada");
      if (!pide) return NextResponse.json({ error: "sin_solicitud", message: "El negocio ya no tiene ese pedido abierto." }, { status: 409 });
      if (servicio === "facturacion") {
        const usuario = limpiarUsuarioFacturama(body.usuario), clave = limpiarClaveFacturama(body.clave), ajustes = limpiarAjustes({ serie: "", iva: body.iva });
        if (!usuario || !clave || !ajustes.ok) return NextResponse.json({ error: "datos", message: "Revisa usuario y contraseña." }, { status: 400 });
        const r = await conectarFacturama(id, null, { usuario, clave, produccion: body.produccion === true }, ajustes);
        if (!r.ok) return NextResponse.json({ error: r.codigo, message: mensajeFactura(r.codigo) }, { status: 409 });
      } else {
        const sid = limpiarSid(body.usuario), token = limpiarToken(body.clave);
        if (!sid || !token) return NextResponse.json({ error: "datos_twilio", message: mensajeTelefono("datos_twilio") }, { status: 400 });
        const r = await conectarTelefono(id, null, { sid, token }, aE164(typeof body.numero === "string" ? body.numero : null));
        if (!r.ok) return NextResponse.json({ error: r.codigo, message: mensajeTelefono(r.codigo), ..."numeros" in r ? { numeros: r.numeros } : {} }, { status: 409 });
      }
      await resolver(id, servicio, "atendida", null);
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
