import "server-only";
import { evaluarPrueba, normalizar, PRODUCTOS_POR_PLAN } from "./core";
import { calcularSaldos } from "./core";
import * as store from "./store";
import type { Espacio } from "./store";
import * as automatizaciones from "./automatizaciones-store";
import { moduloActivo } from "./modulos";
import { catalogoCaja, clientesCaja, NOTA_CAJA, type ClienteCaja, type ProductoCaja, type VentaValida } from "./caja";

/** Datos para abrir la caja: productos y clientes, todo calculado de lo que el negocio ya registró. */
export async function datosCaja(espacio: Espacio): Promise<{ productos: ProductoCaja[]; clientes: ClienteCaja[] }> {
  const [productos, movs, pagos, contactos] = await Promise.all([
    store.listarProductos(espacio.id), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id),
    moduloActivo(espacio.plan, espacio.modulos, "directorio") ? store.listarContactos(espacio.id) : Promise.resolve([]),
  ]);
  return { productos: catalogoCaja(productos, movs), clientes: clientesCaja(movs, pagos, contactos) };
}

export type ResultadoVenta = { ok: true; lineas: Array<{ nombre: string; unidad: string; cantidad: number; precio: number | null }>; debeAhora: number | null } | { ok: false; codigo: string };

/**
 * Registra una venta de caja como movimientos de salida (y el abono como pago). Mismas reglas que WhatsApp:
 * prueba vigente y con cupo para TODA la venta (no se registra a medias), tope de productos del plan.
 * `numero` = quien cobra (miembro del espacio). Nunca lanza con datos del cliente: errores solo con código.
 */
export async function registrarVentaCaja(espacio: Espacio, numero: string, v: VentaValida): Promise<ResultadoVenta> {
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
  const resueltas: Array<{ id: string | null; nombre: string; unidad: string; cantidad: number; precio: number | null }> = [];
  for (const l of v.lineas) {
    if (l.productoId) {
      const p = porId.get(l.productoId);
      if (!p) return { ok: false, codigo: "producto_no_encontrado" };
      resueltas.push({ id: p.id, nombre: p.nombre, unidad: p.unidad, cantidad: l.cantidad, precio: l.precio });
    } else {
      const k = normalizar(l.nombre ?? "");
      if (!conocidos.has(k)) {
        if (conocidos.size >= max) return { ok: false, codigo: "tope_productos" };
        conocidos.add(k);
      }
      resueltas.push({ id: null, nombre: l.nombre ?? "", unidad: l.unidad, cantidad: l.cantidad, precio: l.precio });
    }
  }

  const fiado = v.forma !== "contado";
  for (const r of resueltas) {
    const id = r.id ?? (await store.productoPorNombre(espacio.id, r.nombre, r.unidad)).id;
    const monto = r.precio == null ? null : Math.round(r.precio * r.cantidad * 100) / 100;
    await store.insertarMovimiento(espacio.id, id, {
      tipo: "salida", producto: r.nombre, cantidad: r.cantidad, unidad: r.unidad,
      contraparte: v.cliente, monto, fiado: fiado && monto != null && monto > 0, nota: NOTA_CAJA,
    }, numero);
  }
  if (v.forma === "abono" && v.cliente && v.abono) await store.insertarPago(espacio.id, v.cliente, v.abono, numero);

  if (moduloActivo(espacio.plan, espacio.modulos, "automatizaciones")) {
    await automatizaciones.alRegistrar(espacio.id, [
      ...resueltas.map((r) => ({ evento: "venta" as const, producto: r.nombre, cantidad: r.cantidad, unidad: r.unidad, contraparte: v.cliente, monto: r.precio == null ? null : r.precio * r.cantidad })),
      ...(v.forma === "abono" && v.cliente && v.abono ? [{ evento: "pago" as const, contraparte: v.cliente, monto: v.abono }] : []),
    ]).catch(() => undefined);
  }

  let debeAhora: number | null = null;
  if (v.cliente && fiado) {
    const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
    debeAhora = calcularSaldos(movs, pagos).find((s) => normalizar(s.contraparte) === normalizar(v.cliente!))?.saldo ?? 0;
  }
  return { ok: true, lineas: resueltas.map(({ nombre, unidad, cantidad, precio }) => ({ nombre, unidad, cantidad, precio })), debeAhora };
}
