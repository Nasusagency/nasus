import { after, NextRequest, NextResponse } from "next/server";
import * as store from "@/lib/asistente/store";
import { accesoApi } from "@/lib/asistente/acceso-api";
import { numeroDeIdentidad } from "@/lib/asistente/chat-web";
import { moduloActivo } from "@/lib/asistente/modulos";
import { limpiarCodigo, MENSAJES_CAJA, validarPagoCaja, validarVenta } from "@/lib/asistente/caja";
import { anularVentaCaja, corteHoy, ligarCodigo, registrarPagoCaja, registrarVentaCaja } from "@/lib/asistente/caja-store";
import { MENSAJES_PEDIDO, validarPedido, type EstadoPedido } from "@/lib/asistente/pedidos";
import { cambiarPedido, crearPedido, listarPedidos } from "@/lib/asistente/pedidos-store";
import { cancelarCobroMp, crearCobroMp, estadoCobroMp } from "@/lib/asistente/cobros-mp-store";
import { desconectarMp } from "@/lib/asistente/mercadopago-negocio";
import { FORMAS_PAGO, type FormaPago } from "@/lib/asistente/caja";
import { enlaceFactura } from "@/lib/asistente/factura-enlace";
import { facturarSiSiempre, facturaSiempre } from "@/lib/asistente/facturas-auto";
import { cuentaFacturamaDe, facturasDeVentas, facturasDisponibles } from "@/lib/asistente/facturas-store";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function abrir(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return { error: new NextResponse(null, { status: 404 }) } as const;
  const espacio = await store.getEspacioPorToken(token).catch(() => null);
  if (!espacio) return { error: new NextResponse(null, { status: 404 }) } as const;
  const quien = await accesoApi(token, espacio);
  if (!quien) return { error: new NextResponse(null, { status: 401 }) } as const;
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja")) return { error: NextResponse.json({ error: "modulo", message: "La caja está apagada." }, { status: 403 }) } as const;
  return { espacio, quien } as const;
}

/** Corte de caja de hoy (o `?vista=pedidos`). Lectura: también la ve el soporte de Nasus. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const a = await abrir((await params).token);
  if ("error" in a) return a.error;
  const sinCache = { headers: { "cache-control": "private, no-store" } };
  try {
    const cobroId = req.nextUrl.searchParams.get("cobro");
    if (cobroId) {
      if (!/^[0-9a-f-]{36}$/i.test(cobroId)) return NextResponse.json({ error: "cobro_no_encontrado" }, { status: 404 });
      const e = await estadoCobroMp(a.espacio, cobroId);
      const factura = e?.estado === "pagado" ? await enlaceFactura(a.espacio.id, e.ventaId) : null;
      return e ? NextResponse.json({ ok: true, ...e, factura }, sinCache) : NextResponse.json({ error: "cobro_no_encontrado" }, { status: 404 });
    }
    if (req.nextUrl.searchParams.get("vista") === "pedidos") return NextResponse.json({ ok: true, pedidos: await listarPedidos(a.espacio.id, { cerradosDias: 2 }) }, sinCache);
    const corte = await corteHoy(a.espacio);
    // Facturas de las ventas del corte (solo si el negocio conectó Facturama).
    const cuenta = facturasDisponibles() ? await cuentaFacturamaDe(a.espacio.id).catch(() => null) : null;
    const facturas = cuenta ? await facturasDeVentas(a.espacio.id, corte.tickets.map((t) => t.ventaId), cuenta.produccion).catch(() => ({})) : null;
    return NextResponse.json({ ok: true, corte, facturas }, sinCache);
  } catch (err) {
    console.error("[asistente/caja]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 500 });
  }
}

/**
 * Cobrar en la caja del tablero. Sesión de la persona (o la contraseña del dueño), mismo origen y módulo «caja».
 * Cualquier rol cobra (es operación diaria); el soporte de Nasus no vende por el negocio.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const origen = req.headers.get("origin");
  if (!origen || (origen !== new URL(req.url).origin && origen !== (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, ""))) return new NextResponse(null, { status: 403 });
  const a = await abrir(token);
  if ("error" in a) return a.error;
  const { espacio, quien } = a;
  if (quien.via === "soporte") return NextResponse.json({ error: "soporte", message: "El soporte de Nasus no cobra por el negocio." }, { status: 403 });

  const cuerpo = await req.json().catch(() => null) as Record<string, unknown> | null;
  const accion = ["pago", "anular", "pedido", "pedido_estado", "codigo", "cobro_mp", "cobro_mp_cancelar", "mp_desconectar"].includes(cuerpo?.accion as string) ? cuerpo!.accion as string : "venta";
  const mal = (codigo: string, status = 400) => NextResponse.json({ error: codigo, message: MENSAJES_CAJA[codigo] ?? MENSAJES_PEDIDO[codigo] ?? "Revisa los datos." }, { status });
  try {
    const numero = await numeroDeIdentidad(espacio.id, quien);
    if (!numero) return NextResponse.json({ error: "sin_miembro" }, { status: 403 });
    if (accion === "mp_desconectar") {
      if (quien.rol !== "dueno") return mal("sin_permiso_mp", 403);
      await desconectarMp(espacio.id);
      return NextResponse.json({ ok: true });
    }
    if (accion === "cobro_mp_cancelar") {
      const id = typeof cuerpo?.id === "string" && /^[0-9a-f-]{36}$/i.test(cuerpo.id) ? cuerpo.id : null;
      if (!id) return mal("cobro_no_encontrado");
      const r = await cancelarCobroMp(espacio, id, numero, quien.rol);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, r.codigo === "sin_permiso" ? 403 : 409);
    }
    if (accion === "cobro_mp") {
      const v = validarVenta({ ...cuerpo, forma: "contado" });
      if (!v.ok) return mal(v.codigo);
      const r = await crearCobroMp(espacio, numero, v.venta);
      return r.ok ? NextResponse.json({ ...r, descuento: v.venta.descuento ?? 0 }) : mal(r.codigo, 409);
    }
    if (accion === "codigo") {
      // Ligar un código de barras a un producto cambia el catálogo: solo dueño o encargado.
      if (quien.rol === "equipo") return mal("sin_permiso_codigo", 403);
      const productoId = typeof cuerpo?.productoId === "string" && /^[0-9a-f-]{36}$/i.test(cuerpo.productoId) ? cuerpo.productoId : null;
      const codigo = cuerpo?.codigo == null || cuerpo.codigo === "" ? null : limpiarCodigo(cuerpo.codigo);
      if (!productoId) return mal("producto_no_encontrado");
      if (cuerpo?.codigo && !codigo) return mal("codigo_invalido");
      const r = await ligarCodigo(espacio, productoId, codigo);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, 409);
    }
    if (accion === "anular") {
      const ventaId = typeof cuerpo?.ventaId === "string" && /^[0-9a-f-]{36}$/i.test(cuerpo.ventaId) ? cuerpo.ventaId : null;
      if (!ventaId) return mal("venta_no_encontrada");
      const r = await anularVentaCaja(espacio, ventaId, numero, quien.rol);
      return r.ok ? NextResponse.json({ ok: true }) : mal(r.codigo, r.codigo === "sin_permiso" ? 403 : 409);
    }
    if (accion === "pedido") {
      const p = validarPedido(cuerpo);
      if (!p.ok) return mal(p.codigo);
      const r = await crearPedido(espacio, numero, p.pedido, "caja");
      return r.ok ? NextResponse.json({ ok: true, pedido: r.pedido }) : mal(r.codigo, 409);
    }
    if (accion === "pedido_estado") {
      const id = typeof cuerpo?.id === "string" && /^[0-9a-f-]{36}$/i.test(cuerpo.id) ? cuerpo.id : null;
      const estado = ["apartado", "listo", "entregado", "cancelado"].includes(cuerpo?.estado as string) ? cuerpo!.estado as EstadoPedido : null;
      if (!id || !estado) return mal("pedido_no_encontrado");
      const formaPago: FormaPago = FORMAS_PAGO.includes(cuerpo?.formaPago as FormaPago) ? cuerpo!.formaPago as FormaPago : "efectivo";
      const r = await cambiarPedido(espacio, id, estado, numero, quien.rol, { pagoResto: cuerpo?.pagoResto !== false, formaPago });
      return r.ok ? NextResponse.json({ ok: true, pedido: r.pedido, debeAhora: r.debeAhora ?? null }) : mal(r.codigo, r.codigo === "sin_permiso_cancelar" ? 403 : 409);
    }
    if (accion === "pago") {
      const p = validarPagoCaja(cuerpo);
      if (!p.ok) return mal(p.codigo);
      const r = await registrarPagoCaja(espacio, numero, p.pago);
      return r.ok ? NextResponse.json({ ok: true, debeAhora: r.debeAhora, folio: r.folio }) : mal(r.codigo, 409);
    }
    const v = validarVenta(cuerpo);
    if (!v.ok) return mal(v.codigo);
    const r = await registrarVentaCaja(espacio, numero, v.venta);
    if (!r.ok) return NextResponse.json({ error: r.codigo, message: MENSAJES_CAJA[r.codigo] ?? "No se pudo registrar." }, { status: 409 });
    // Pagada completa: su cliente puede pedir la factura solo, o se le factura sola si es de los de siempre.
    const pagada = v.venta.forma === "contado" && v.venta.lineas.every((l) => l.precio != null);
    const siempre = pagada && await facturaSiempre(espacio.id, v.venta.cliente);
    if (siempre) after(() => facturarSiSiempre(espacio, r.ventaId, v.venta.cliente));
    const factura = pagada && !siempre ? await enlaceFactura(espacio.id, r.ventaId) : null;
    return NextResponse.json({ ok: true, factura, facturandoSola: siempre, lineas: r.lineas, debeAhora: r.debeAhora, total: v.venta.total, formaPago: v.venta.formaPago, folio: r.folio, descuento: v.venta.descuento ?? 0 });
  } catch (err) {
    console.error("[asistente/caja]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo", message: "No se pudo registrar. Intenta de nuevo." }, { status: 500 });
  }
}
