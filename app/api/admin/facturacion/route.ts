import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin/require-admin";
import { limpiarCliente, limpiarEmisor, limpiarProducto, mensaje } from "@/lib/facturacion/armar";
import { revisarConexion } from "@/lib/facturacion/conexion";
import { facturamaEsSandbox, leerCuentaFacturama } from "@/lib/facturacion/facturama";
import { anotarDevolucion, anotarPagoManual, correrFacturacion, facturarCobro, globalDelMes, guardarAjustes, moverCobro, notaCredito, pagoDePpd, revisarEstado } from "@/lib/facturacion/motor";
import { mesDe } from "@/lib/facturacion/reglas";
import { archivarProducto, cancelarFactura, crearCliente, crearProducto, emitirFactura, enviarComprobante, guardarEmisor, leerFacturacion, type Res } from "@/lib/facturacion/store";
import { FORMAS_PAGO } from "@/lib/facturacion/validar";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Facturación (admin). Una sola ruta con `accion`: probar | emisor | cliente | producto | archivar_producto | emitir | cancelar |
 * enviar | estado | nota_credito | pago_ppd | ajustes | revisar | cobro_facturar | cobro_mover | cobro_devolucion | cobro_nuevo | global.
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
  const uuid = (v: unknown) => (typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? v : null);
  const responder = (r: Res<unknown>) => (r.ok ? NextResponse.json({ ok: true, ...(r.data && typeof r.data === "object" ? r.data : {}) }) : fallo(r.codigo, r.codigo.startsWith("facturama_") || r.codigo === "en_revision" || r.codigo === "timbrada_sin_guardar" ? 502 : 400));
  const forma = (v: unknown) => (typeof v === "string" && v !== "99" && (FORMAS_PAGO as readonly string[]).includes(v) ? v : null);
  const monto = (v: unknown) => { const x = Math.round(Number(v) * 100) / 100; return Number.isFinite(x) && x > 0 && x <= 100_000_000 ? x : null; };
  // Fecha del calendario de México, nunca futura.
  const hoyMx = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
  const dia = (v: unknown) => (typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) && !Number.isNaN(Date.parse(v)) && v <= hoyMx ? v : null);

  switch (b.accion) {
    case "probar": {
      const datos = await leerFacturacion().catch(() => null);
      if (!datos) return fallo("sin_base", 500);
      if (!datos.emisor) return fallo("sin_emisor");
      const r = await leerCuentaFacturama();
      return r.ok ? NextResponse.json({ ok: true, produccion: !facturamaEsSandbox(), revision: revisarConexion(r.data, datos.emisor) }) : fallo(r.codigo, 502);
    }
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
      const intento = uuid(b.intento);
      if (!intento) return fallo("json_invalido");
      return responder(await emitirFactura({ clienteId, lineas, formaPago, metodoPago, retenerIsr: b.retenerIsr !== false, intento, repetir: b.repetir === true }));
    }
    case "cancelar": {
      const id = uuid(b.id);
      if (!id) return fallo("no_cancelable");
      const motivo = typeof b.motivo === "string" ? b.motivo : "";
      const sust = uuid(b.uuidSustituto) ?? undefined;
      return responder(await cancelarFactura(id, motivo, sust));
    }
    case "enviar": {
      const id = uuid(b.id);
      return id ? responder(await enviarComprobante(id)) : fallo("no_encontrado");
    }
    case "estado": {
      const id = uuid(b.id);
      return id ? responder(await revisarEstado(id)) : fallo("no_encontrado");
    }
    case "nota_credito": {
      const id = uuid(b.id), m = monto(b.monto), f = forma(b.formaPago), intento = uuid(b.intento);
      if (!id || !intento) return fallo("no_encontrado");
      if (!m) return fallo("monto_invalido");
      return f ? responder(await notaCredito(id, m, f, intento)) : fallo("factura_invalida:forma_pago_invalida");
    }
    case "pago_ppd": {
      const id = uuid(b.id), m = monto(b.monto), f = forma(b.formaPago), fecha = dia(b.fecha), intento = uuid(b.intento);
      if (!id || !intento) return fallo("no_encontrado");
      if (!m) return fallo("monto_invalido");
      if (!fecha) return fallo("fecha_invalida");
      return f ? responder(await pagoDePpd(id, { monto: m, fecha, formaPago: f, intento })) : fallo("factura_invalida:forma_pago_invalida");
    }
    case "ajustes": {
      const clave = (v: unknown) => (typeof v === "string" && /^\d{8}$/.test(v.trim()) ? v.trim() : null);
      const cambios: Parameters<typeof guardarAjustes>[0] = {};
      if (typeof b.auto === "boolean") cambios.auto = b.auto;
      for (const k of ["clave_membresia", "clave_servicios"] as const) if (k in b) {
        cambios[k] = clave(b[k]);
        if (b[k] && !cambios[k]) return fallo("clave_invalida");
      }
      if ("clave_unidad" in b) { const u = String(b.clave_unidad ?? "").trim().toUpperCase(); if (!/^[A-Z0-9]{2,3}$/.test(u)) return fallo("unidad_invalida"); cambios.clave_unidad = u; }
      if ("iva_tasa" in b) { const t = Number(b.iva_tasa); if (![0, 0.08, 0.16].includes(t)) return fallo("tasa_invalida"); cambios.iva_tasa = t; }
      if ("retencion" in b) { if (b.retencion !== "revisar" && b.retencion !== "sin") return fallo("retencion_invalida"); cambios.retencion = b.retencion; }
      return Object.keys(cambios).length ? responder(await guardarAjustes(cambios)) : fallo("accion_invalida");
    }
    case "revisar": {
      const r = await correrFacturacion(230_000);
      return r ? NextResponse.json({ ok: true, resumen: r }) : fallo("sin_base", 500);
    }
    case "cobro_facturar": {
      const id = uuid(b.id);
      return id ? responder(await facturarCobro(id, b.retener === true)) : fallo("cobro_no_encontrado");
    }
    case "cobro_mover": {
      const id = uuid(b.id);
      if (!id) return fallo("cobro_no_encontrado");
      return b.a === "excluido" || b.a === "pendiente" ? responder(await moverCobro(id, b.a)) : fallo("accion_invalida");
    }
    case "cobro_devolucion": {
      const id = uuid(b.id), m = monto(b.monto);
      if (!id) return fallo("cobro_no_encontrado");
      return m ? responder(await anotarDevolucion(id, m)) : fallo("monto_invalido");
    }
    case "cobro_nuevo": {
      const intento = uuid(b.intento), m = monto(b.monto), f = forma(b.formaPago), fecha = dia(b.fecha), clienteId = uuid(b.clienteId);
      const concepto = typeof b.concepto === "string" ? b.concepto.trim().replace(/\s+/g, " ").slice(0, 500) : "";
      if (!intento) return fallo("json_invalido");
      if (!m) return fallo("monto_invalido");
      if (!fecha) return fallo("fecha_invalida");
      if (!concepto) return fallo("concepto_requerido");
      if (b.clienteId && !clienteId) return fallo("cliente_no_encontrado");
      return f ? responder(await anotarPagoManual({ intento, clienteId, concepto, monto: m, formaPago: f, fecha })) : fallo("factura_invalida:forma_pago_invalida");
    }
    case "global":
      return typeof b.mes === "string" && b.mes < mesDe(new Date()) ? responder(await globalDelMes(b.mes)) : fallo("mes_abierto");
    default:
      return fallo("accion_invalida");
  }
}
