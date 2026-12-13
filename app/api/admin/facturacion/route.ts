import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { limpiarCliente, limpiarEmisor, limpiarProducto, mensaje } from "@/lib/facturacion/armar";
import { archivarProducto, cancelarFactura, crearCliente, crearProducto, emitirFactura, guardarEmisor } from "@/lib/facturacion/store";
import { FORMAS_PAGO } from "@/lib/facturacion/validar";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Facturación (admin). Una sola ruta con `accion`: emisor | cliente | producto | archivar_producto | emitir | cancelar.
 * Solo sesión de admin (sin ella, 404) y mismo origen. Las respuestas llevan códigos y mensajes, nunca datos fiscales de más.
 */
export async function POST(req: Request) {
  if (!(await isAdminRequest(req))) return new Response("No encontrado", { status: 404 });
  const origin = req.headers.get("origin");
  let mismoOrigen = false;
  try { mismoOrigen = !!origin && new URL(origin).host === new URL(req.url).host; } catch { mismoOrigen = false; }
  if (!mismoOrigen) return NextResponse.json({ error: "origen" }, { status: 403 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "json_invalido" }, { status: 400 }); }
  if (!b || typeof b !== "object") return NextResponse.json({ error: "json_invalido" }, { status: 400 });

  const fallo = (codigo: string, status = 400) => NextResponse.json({ error: codigo, message: mensaje(codigo) }, { status });
  const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

  switch (b.accion) {
    case "emisor": {
      const v = limpiarEmisor(b);
      if (!v.ok) return fallo(v.codigo);
      const r = await guardarEmisor(v.v);
      return r.ok ? NextResponse.json({ ok: true }) : fallo(r.codigo, 500);
    }
    case "cliente": {
      const v = limpiarCliente(b);
      if (!v.ok) return fallo(v.codigo);
      const r = await crearCliente(v.v);
      return r.ok ? NextResponse.json({ ok: true }) : fallo(r.codigo, 500);
    }
    case "producto": {
      const v = limpiarProducto(b);
      if (!v.ok) return fallo(v.codigo);
      const r = await crearProducto(v.v);
      return r.ok ? NextResponse.json({ ok: true }) : fallo(r.codigo, 500);
    }
    case "archivar_producto": {
      const id = uuid(b.id);
      if (!id) return fallo("producto_no_encontrado");
      const r = await archivarProducto(id);
      return r.ok ? NextResponse.json({ ok: true }) : fallo(r.codigo, 500);
    }
    case "emitir": {
      const clienteId = uuid(b.clienteId);
      if (!clienteId) return fallo("cliente_no_encontrado");
      const formaPago = typeof b.formaPago === "string" && (FORMAS_PAGO as readonly string[]).includes(b.formaPago) ? b.formaPago : null;
      const metodoPago = b.metodoPago === "PPD" ? "PPD" : b.metodoPago === "PUE" ? "PUE" : null;
      if (!formaPago || !metodoPago) return fallo("factura_invalida:forma_pago_invalida");
      const lineas = Array.isArray(b.lineas) ? b.lineas.slice(0, 50).map((l) => ({
        productoId: uuid((l as Record<string, unknown>)?.productoId) ?? "", cantidad: Number((l as Record<string, unknown>)?.cantidad),
        descuento: Number((l as Record<string, unknown>)?.descuento) || undefined,
      })) : [];
      if (!lineas.length) return fallo("sin_conceptos");
      if (lineas.some((l) => !l.productoId)) return fallo("producto_no_encontrado");
      const r = await emitirFactura({ clienteId, lineas, formaPago, metodoPago, retenerIsr: b.retenerIsr !== false });
      return r.ok ? NextResponse.json({ ok: true, uuid: r.data.uuid }) : fallo(r.codigo, r.codigo.startsWith("facturama_") ? 502 : 400);
    }
    case "cancelar": {
      const id = uuid(b.id);
      if (!id) return fallo("no_cancelable");
      const motivo = typeof b.motivo === "string" ? b.motivo : "";
      const sust = uuid(b.uuidSustituto) ?? undefined;
      const r = await cancelarFactura(id, motivo, sust);
      return r.ok ? NextResponse.json({ ok: true }) : fallo(r.codigo, r.codigo.startsWith("facturama_") ? 502 : 400);
    }
    default:
      return fallo("accion_invalida");
  }
}
