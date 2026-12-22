import { NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { numeroDeIdentidad } from "@/lib/asistente/chat-web";
import { moduloActivo } from "@/lib/asistente/modulos";
import { limpiarAjustes, limpiarClaveFacturama, limpiarUsuarioFacturama, mensajeFactura, validarReceptor } from "@/lib/asistente/factura-venta";
import { borrarFiscal, cambiarSiempre, enlaceFactura, fiscalDe, guardarFiscal } from "@/lib/asistente/factura-enlace";
import { globalDeNegocio, impuestoProducto, preferenciasFactura, revisarCuentaNegocio } from "@/lib/asistente/facturas-auto";
import { esMes } from "@/lib/facturacion/reglas";
import { ajustarFacturama, archivoFactura, cancelarFactura, conectarFacturama, cuentaFacturamaDe, desconectarFacturama, facturarVenta, facturasDisponibles, liberarFactura, revisarCancelacion } from "@/lib/asistente/facturas-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ID = /^[0-9a-f-]{36}$/i;

async function abrir(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: new NextResponse(null, { status: 404 }) } as const;
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { error: new NextResponse(null, { status: 404 }) } as const;
  const quien = await accesoApi(token, espacio);
  if (!quien) return { error: new NextResponse(null, { status: 401 }) } as const;
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja")) return { error: NextResponse.json({ error: "modulo", message: "La caja está apagada." }, { status: 403 }) } as const;
  return { espacio, quien } as const;
}

/** PDF o XML de una factura (`?id=<id>&formato=pdf|xml`), bajado de Facturama al momento. Cualquier persona del tablero. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir((await params).token);
  if ("error" in a) return a.error;
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const formato = req.nextUrl.searchParams.get("formato") === "xml" ? "xml" : "pdf";
  if (!ID.test(id)) return new NextResponse(null, { status: 404 });
  try {
    const r = await archivoFactura(a.espacio, id, formato);
    if (!r.ok) return NextResponse.json({ error: r.codigo, message: mensajeFactura(r.codigo) }, { status: r.codigo === "factura_no_encontrada" ? 404 : 502 });
    const nombre = `factura-${(r.uuid ?? id).slice(0, 8)}.${formato}`;
    return new NextResponse(Buffer.from(r.base64, "base64"), {
      headers: {
        "content-type": formato === "pdf" ? "application/pdf" : "application/xml; charset=utf-8",
        "content-disposition": `attachment; filename="${nombre}"`, "cache-control": "private, no-store",
        "x-content-type-options": "nosniff", "content-security-policy": "sandbox", "referrer-policy": "no-referrer",
      },
    });
  } catch (err) {
    console.error("[asistente/facturas]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}

/**
 * Facturación de la caja con la cuenta de Facturama del negocio. Sesión de la persona (o la contraseña del dueño),
 * mismo origen y módulo «caja»; el soporte de Nasus nunca factura ni ve credenciales.
 * - conectar / ajustes / desconectar: solo el dueño.
 * - facturar y estado (cómo va una cancelación): cualquier rol (es operación de mostrador).
 * - cancelar: dueño o encargado · liberar (factura atorada): solo el dueño.
 * - auto (enlace, clientes frecuentes, global) y revisar la cuenta: solo el dueño.
 * - fiscal_* (datos fiscales de sus clientes), producto (IVA y clave del SAT) y global de un mes cerrado: dueño o encargado.
 * - enlace (para mandárselo al cliente) y datos ya guardados de un cliente: cualquier rol.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const a = await abrir(token);
  if ("error" in a) return a.error;
  const { espacio, quien } = a;
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte", message: "El soporte de Nasus no factura por el negocio." }, { status: 403 });
  const mal = (codigo: string, status = 400) => NextResponse.json({ error: codigo, message: mensajeFactura(codigo) }, { status });
  if (!facturasDisponibles()) return mal("facturacion_apagada", 403);
  if (espacio.estado === "vencido") return NextResponse.json({ error: "bloqueado", message: "Tu prueba terminó." }, { status: 403 });

  const cuerpo = await req.json().catch(() => null) as Record<string, unknown> | null;
  const accion = typeof cuerpo?.accion === "string" ? cuerpo.accion : "";
  try {
    if (accion === "conectar" || accion === "ajustes" || accion === "desconectar") {
      if (quien.rol !== "dueno") return mal("sin_permiso_factura", 403);
      if (accion === "desconectar") { await desconectarFacturama(espacio.id); return NextResponse.json({ ok: true }); }
      const aj = limpiarAjustes(cuerpo);
      if (!aj.ok) return mal(aj.codigo);
      if (accion === "ajustes") {
        if (!(await cuentaFacturamaDe(espacio.id))) return mal("sin_cuenta", 409);
        await ajustarFacturama(espacio.id, aj);
        return NextResponse.json({ ok: true });
      }
      const usuario = limpiarUsuarioFacturama(cuerpo?.usuario), clave = limpiarClaveFacturama(cuerpo?.clave);
      if (!usuario || !clave) return mal("credenciales_invalidas");
      const r = await conectarFacturama(espacio.id, quien.miembroId, { usuario, clave, produccion: cuerpo?.produccion === true }, aj);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, 409);
    }

    if (accion === "auto" || accion === "revisar") {
      if (quien.rol !== "dueno") return mal("sin_permiso_factura", 403);
      if (accion === "revisar") {
        const r = await revisarCuentaNegocio(espacio.id);
        return r.ok ? NextResponse.json(r) : mal(r.codigo, 409);
      }
      const cual = cuerpo?.cual === "enlace" || cuerpo?.cual === "auto_clientes" || cuerpo?.cual === "auto_global" ? cuerpo.cual : null;
      if (!cual || typeof cuerpo?.encendido !== "boolean") return mal("accion_invalida");
      if (!(await cuentaFacturamaDe(espacio.id))) return mal("sin_cuenta", 409);
      await preferenciasFactura(espacio.id, cual, cuerpo.encendido);
      return NextResponse.json({ ok: true });
    }
    if (accion === "fiscal_guardar" || accion === "fiscal_siempre" || accion === "fiscal_borrar" || accion === "producto" || accion === "global") {
      if (quien.rol === "equipo") return mal("sin_permiso_cancelar", 403);
      const fid = typeof cuerpo?.id === "string" && ID.test(cuerpo.id) ? cuerpo.id : null;
      if (accion === "fiscal_guardar") {
        const rec = validarReceptor(cuerpo?.receptor);
        if (!rec.ok) return mal(rec.codigo);
        const r = await guardarFiscal(espacio.id, typeof cuerpo?.cliente === "string" ? cuerpo.cliente : "", rec.receptor, { tarjeta: cuerpo?.tarjeta === "credito" ? "credito" : "debito", origen: "negocio", siempre: cuerpo?.siempre === true });
        return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo);
      }
      if (accion === "global") {
        const cuenta = await cuentaFacturamaDe(espacio.id), quienPide = await numeroDeIdentidad(espacio.id, quien);
        if (!cuenta) return mal("sin_cuenta", 409);
        if (!esMes(cuerpo?.mes) || !quienPide) return mal("mes_invalido");
        const r = await globalDeNegocio(espacio, cuenta, cuerpo.mes, quienPide);
        return r.ok ? NextResponse.json(r) : mal(r.codigo, 409);
      }
      if (!fid) return mal(accion === "producto" ? "producto_no_encontrado" : "cliente_requerido");
      if (accion === "producto") {
        const iva = cuerpo?.iva === null || cuerpo?.iva === "" ? null : Number(cuerpo?.iva), clave = typeof cuerpo?.clave === "string" && cuerpo.clave.trim() ? cuerpo.clave.trim() : null;
        if (iva !== null && ![0.16, 0.08, 0].includes(iva)) return mal("tasa_invalida");
        if (clave && !/^\d{8}$/.test(clave)) return mal("clave_invalida");
        return (await impuestoProducto(espacio.id, fid, iva, clave)) ? NextResponse.json({ ok: true }) : mal("producto_no_encontrado", 404);
      }
      if (accion === "fiscal_siempre") await cambiarSiempre(espacio.id, fid, cuerpo?.siempre === true);
      else await borrarFiscal(espacio.id, fid);
      return NextResponse.json({ ok: true });
    }
    if (accion === "enlace") {
      const ventaId = typeof cuerpo?.ventaId === "string" && ID.test(cuerpo.ventaId) ? cuerpo.ventaId : null;
      const e = ventaId ? await enlaceFactura(espacio.id, ventaId, false) : null;
      return e ? NextResponse.json({ ok: true, enlace: e.enlace }) : mal("venta_no_encontrada", 404);
    }
    if (accion === "fiscal") {
      const f = typeof cuerpo?.cliente === "string" && cuerpo.cliente.trim() ? await fiscalDe(espacio.id, cuerpo.cliente) : null;
      return NextResponse.json({ ok: true, fiscal: f });
    }

    const numero = await numeroDeIdentidad(espacio.id, quien);
    if (!numero) return NextResponse.json({ error: "sin_miembro" }, { status: 403 });
    const id = typeof cuerpo?.id === "string" && ID.test(cuerpo.id) ? cuerpo.id : null;

    if (accion === "cancelar") {
      const motivo = cuerpo?.motivo === "02" || cuerpo?.motivo === "03" ? cuerpo.motivo : null;
      if (!id) return mal("factura_no_encontrada");
      if (!motivo) return mal("motivo_invalido");
      const r = await cancelarFactura(espacio, id, motivo, quien.rol);
      return r.ok ? NextResponse.json({ ok: true, estado: r.estado }) : mal(r.codigo, r.codigo === "sin_permiso_cancelar" ? 403 : 409);
    }
    if (accion === "estado") {
      if (!id) return mal("factura_no_encontrada");
      const r = await revisarCancelacion(espacio, id);
      return r.ok ? NextResponse.json({ ok: true, estado: r.estado }) : mal(r.codigo, 409);
    }
    if (accion === "liberar") {
      if (!id) return mal("factura_no_encontrada");
      const r = await liberarFactura(espacio, id, quien.rol);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, r.codigo === "sin_permiso_factura" ? 403 : 409);
    }
    if (accion === "facturar") {
      const ventaId = typeof cuerpo?.ventaId === "string" && ID.test(cuerpo.ventaId) ? cuerpo.ventaId : null;
      const folio = Number(cuerpo?.folio);
      const ref = ventaId ? { ventaId } : Number.isInteger(folio) && folio > 0 && folio < 1e9 ? { folio } : null;
      if (!ref) return mal("venta_no_encontrada");
      const rec = validarReceptor(cuerpo?.receptor);
      if (!rec.ok) return mal(rec.codigo);
      const r = await facturarVenta(espacio, numero, ref, rec.receptor, cuerpo?.tarjeta === "credito" ? "credito" : "debito");
      return r.ok ? NextResponse.json({ ok: true, factura: r.factura }) : mal(r.codigo, 409);
    }
    return mal("accion_invalida");
  } catch (err) {
    console.error("[asistente/facturas]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", message: "No se pudo. Intenta de nuevo." }, { status: 500 });
  }
}
