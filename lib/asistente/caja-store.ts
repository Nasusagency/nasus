import "server-only";
import { evaluarPrueba, normalizar, PRODUCTOS_POR_PLAN } from "./core";
import { calcularSaldos } from "./core";
import * as store from "./store";
import type { Espacio } from "./store";
import * as automatizaciones from "./automatizaciones-store";
import { moduloActivo } from "./modulos";
import { buscarPorCodigo, catalogoCaja, clientesCaja, corteDeCaja, inicioDiaMexico, NOTA_CAJA, type ClienteCaja, type Corte, type FormaPago, type ProductoCaja, type VentaValida } from "./caja";
import type { Rol } from "./roles";
import { createServiceClient } from "@/lib/supabase/service";
import { ventaFacturada } from "./facturas-store";

/** Datos para abrir la caja: productos y clientes, todo calculado de lo que el negocio ya registró. */
export async function datosCaja(espacio: Espacio): Promise<{ productos: ProductoCaja[]; clientes: ClienteCaja[] }> {
  const [productos, movs, pagos, contactos] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id),
    moduloActivo(espacio.plan, espacio.modulos, "directorio") ? store.listarContactos(espacio.id) : Promise.resolve([]),
  ]);
  return { productos: catalogoCaja(productos, movs), clientes: clientesCaja(movs, pagos, contactos) };
}

const importe = (l: { precio: number | null; cantidad: number; monto?: number | null }) =>
  l.monto !== undefined ? l.monto : l.precio == null ? null : Math.round(l.precio * l.cantidad * 100) / 100;

/**
 * Liga un código de barras o SKU a un producto (dueño o encargado). Un código es de un solo producto
 * del negocio; null lo quita.
 */
export async function ligarCodigo(espacio: Espacio, productoId: string, codigo: string | null): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const productos = await store.listarProductos(espacio.id);
  if (!productos.some((p) => p.id === productoId)) return { ok: false, codigo: "producto_no_encontrado" };
  if (codigo) {
    const otro = buscarPorCodigo(productos.map((p) => ({ id: p.id, sku: p.sku ?? null })), codigo);
    if (otro && otro.id !== productoId) return { ok: false, codigo: "codigo_repetido" };
  }
  const r = await base().from("asistente_productos").update({ sku: codigo }).eq("id", productoId).eq("espacio_id", espacio.id);
  if (r.error) throw new Error("asistente_producto_datos_base");
  return { ok: true };
}

const saldoDe = async (espacioId: string, cliente: string) => {
  const [movs, pagos] = await Promise.all([store.listarMovimientos(espacioId), store.listarPagos(espacioId)]);
  return calcularSaldos(movs, pagos).find((s) => normalizar(s.contraparte) === normalizar(cliente))?.saldo ?? 0;
};

export type ResultadoVenta = { ok: true; lineas: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }>; debeAhora: number | null; folio: number | null; ventaId: string } | { ok: false; codigo: string };

/**
 * Registra una venta de caja como movimientos de salida (y el abono como pago). Mismas reglas que WhatsApp:
 * prueba vigente y con cupo para TODA la venta (no se registra a medias), tope de productos del plan.
 * `numero` = quien cobra (miembro del espacio). Nunca lanza con datos del cliente: errores solo con código.
 */
export async function registrarVentaCaja(espacio: Espacio, numero: string, v: VentaValida, opciones: { ventaId?: string } = {}): Promise<ResultadoVenta> {
  const usados = await store.contarMovimientos(espacio.id);
  const estado = evaluarPrueba(espacio, usados);
  if (!estado.permitido) {
    if (estado.motivo === "vencida") await store.marcarVencido(espacio.id);
    return { ok: false, codigo: "bloqueado" };
  }
  if (Number.isFinite(estado.restantes) && v.lineas.length > estado.restantes) return { ok: false, codigo: "cupo" };

  const productos = await store.listarProductos(espacio.id);
  const porId = new Map(productos.map((p) => [p.id, p]));
  const conocidos = new Set(productos.map((p) => normalizar(p.nombre)));
  const max = PRODUCTOS_POR_PLAN[espacio.plan] ?? PRODUCTOS_POR_PLAN.basica;
  // Resuelve todo antes de escribir: o entra la venta completa o nada.
  const resueltas: Array<{ id: string | null; nombre: string; unidad: string; cantidad: number; precio: number | null; monto: number | null }> = [];
  for (const l of v.lineas) {
    if (l.productoId) {
      const p = porId.get(l.productoId);
      if (!p) return { ok: false, codigo: "producto_no_encontrado" };
      resueltas.push({ id: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: l.cantidad, precio: l.precio, monto: importe(l) });
    } else {
      const k = normalizar(l.nombre ?? "");
      if (!conocidos.has(k)) {
        if (conocidos.size >= max) return { ok: false, codigo: "tope_productos" };
        conocidos.add(k);
      }
      resueltas.push({ id: null, nombre: l.nombre ?? "", unidad: l.unidad, cantidad: l.cantidad, precio: l.precio, monto: importe(l) });
    }
  }

  const fiado = v.forma !== "contado";
  const ventaId = opciones.ventaId ?? crypto.randomUUID();
  const folio = await store.siguienteFolio(espacio.id).catch(() => null);
  for (const r of resueltas) {
    const id = r.id ?? (await store.productoPorNombre(espacio.id, r.nombre, r.unidad)).id;
    const monto = r.monto;
    await store.insertarMovimiento(espacio.id, id, {
      tipo: "salida", producto: r.nombre, cantidad: r.cantidad, unidad: r.unidad,
      contraparte: v.cliente, monto, fiado: fiado && monto != null && monto > 0, nota: NOTA_CAJA,
    }, numero, {}, { venta_id: ventaId, forma_pago: v.forma === "contado" ? v.formaPago : null, folio });
  }
  if (v.forma === "abono" && v.cliente && v.abono) await store.insertarPago(espacio.id, v.cliente, v.abono, numero, { venta_id: ventaId, forma_pago: v.formaPago, folio });

  if (moduloActivo(espacio.plan, espacio.modulos, "automatizaciones")) {
    await automatizaciones.alRegistrar(espacio.id, [
      ...resueltas.map((r) => ({ evento: "venta" as const, producto: r.nombre, cantidad: r.cantidad, unidad: r.unidad, contraparte: v.cliente, monto: r.monto })),
      ...(v.forma === "abono" && v.cliente && v.abono ? [{ evento: "pago" as const, contraparte: v.cliente, monto: v.abono }] : []),
    ]).catch(() => undefined);
  }

  let debeAhora: number | null = null;
  if (v.cliente && fiado) debeAhora = await saldoDe(espacio.id, v.cliente);
  return { ok: true, lineas: resueltas.map(({ nombre, unidad, cantidad, precio }) => ({ nombre, unidad, cantidad, precio })), debeAhora, folio, ventaId };
}

/** Cobrar una deuda desde la caja. Un pago no gasta movimientos de la prueba, pero el espacio debe estar vigente. */
export async function registrarPagoCaja(espacio: Espacio, numero: string, p: { cliente: string; monto: number; formaPago: FormaPago }): Promise<{ ok: true; debeAhora: number; folio: number | null } | { ok: false; codigo: string }> {
  const estado = evaluarPrueba(espacio, await store.contarMovimientos(espacio.id));
  if (!estado.permitido && estado.motivo === "vencida") { await store.marcarVencido(espacio.id); return { ok: false, codigo: "bloqueado" }; }
  const folio = await store.siguienteFolio(espacio.id).catch(() => null);
  await store.insertarPago(espacio.id, p.cliente, p.monto, numero, { venta_id: crypto.randomUUID(), forma_pago: p.formaPago, folio });
  if (moduloActivo(espacio.plan, espacio.modulos, "automatizaciones")) {
    await automatizaciones.alRegistrar(espacio.id, [{ evento: "pago", contraparte: p.cliente, monto: p.monto }]).catch(() => undefined);
  }
  return { ok: true, debeAhora: await saldoDe(espacio.id, p.cliente), folio };
}

/** Corte de hoy (hora de México). */
export async function corteHoy(espacio: Espacio): Promise<Corte> {
  const desde = inicioDiaMexico();
  const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id, { desde }), store.listarPagos(espacio.id, { desde })]);
  // Pedidos: los anticipos de hoy se marcan como tales y lo que se dejó antes en un pedido entregado hoy no es deuda.
  const ids = [...new Set([...movs, ...pagos].map((x) => x.venta_id).filter((x): x is string => !!x))];
  const pedidos = new Set<string>();
  const pagadoAntes = new Map<string, number>();
  if (ids.length) {
    const db = base();
    for (let i = 0; i < ids.length; i += 200) {
      const lote = ids.slice(i, i + 200);
      const [ped, ant] = await Promise.all([
        db.from("asistente_pedidos").select("venta_id").eq("espacio_id", espacio.id).in("venta_id", lote),
        db.from("asistente_pagos").select("venta_id,monto").eq("espacio_id", espacio.id).in("venta_id", lote).is("anulado_at", null).lt("created_at", desde.toISOString()),
      ]);
      if (ped.error || ant.error) throw new Error("asistente_caja_lectura");
      for (const r of ped.data ?? []) pedidos.add(r.venta_id as string);
      for (const r of ant.data ?? []) pagadoAntes.set(r.venta_id as string, (pagadoAntes.get(r.venta_id as string) ?? 0) + Number(r.monto));
    }
  }
  return corteDeCaja(movs, pagos, desde, { pedidos, pagadoAntes });
}

function base() {
  const db = createServiceClient();
  if (!db) throw new Error("asistente_sin_base");
  return db;
}

/**
 * Cancela una venta (o cobro) de caja de HOY: anula sus movimientos y pagos (el inventario y la deuda regresan).
 * Dueño y encargado cancelan cualquiera; el equipo solo lo que cobró esa persona.
 */
export async function anularVentaCaja(espacio: Espacio, ventaId: string, numero: string, rol: Rol): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const db = base();
  const desde = inicioDiaMexico().toISOString();
  const [m, p] = await Promise.all([
    db.from("asistente_movimientos").select("id,registrado_por").eq("espacio_id", espacio.id).eq("venta_id", ventaId).eq("nota", NOTA_CAJA).is("anulado_at", null).gte("created_at", desde),
    db.from("asistente_pagos").select("id,registrado_por").eq("espacio_id", espacio.id).eq("venta_id", ventaId).not("forma_pago", "is", null).is("anulado_at", null).gte("created_at", desde),
  ]);
  if (m.error || p.error) throw new Error("asistente_caja_lectura");
  const filas = [...(m.data ?? []), ...(p.data ?? [])] as Array<{ id: string; registrado_por: string | null }>;
  if (!filas.length) return { ok: false, codigo: "venta_no_encontrada" };
  if (rol === "equipo" && filas.some((f) => f.registrado_por !== numero)) return { ok: false, codigo: "sin_permiso" };
  // Un anticipo de un pedido que no se ha entregado se quita cancelando el pedido, no desde el corte.
  const ped = await db.from("asistente_pedidos").select("id,estado").eq("espacio_id", espacio.id).eq("venta_id", ventaId).maybeSingle();
  if (ped.error) throw new Error("asistente_caja_lectura");
  if (ped.data && ped.data.estado !== "entregado") return { ok: false, codigo: "es_anticipo" };
  // Con factura viva, primero se cancela la factura (si no, el SAT la seguiría viendo como venta).
  if (await ventaFacturada(espacio.id, ventaId)) return { ok: false, codigo: "venta_facturada" };
  const ahora = new Date().toISOString();
  // Solo lo de hoy: el anticipo de otro día se queda (el pedido vuelve a «listo» con su anticipo).
  const [a, b] = await Promise.all([
    db.from("asistente_movimientos").update({ anulado_at: ahora }).eq("espacio_id", espacio.id).eq("venta_id", ventaId).is("anulado_at", null).gte("created_at", desde),
    db.from("asistente_pagos").update({ anulado_at: ahora }).eq("espacio_id", espacio.id).eq("venta_id", ventaId).is("anulado_at", null).gte("created_at", desde),
  ]);
  if (a.error || b.error) throw new Error("asistente_caja_anular");
  if (ped.data) {
    const r = await db.from("asistente_pedidos").update({ estado: "listo", entregado_at: null, updated_at: ahora }).eq("id", ped.data.id).eq("estado", "entregado");
    if (r.error) throw new Error("asistente_pedido_escritura");
  }
  return { ok: true };
}
