import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { evaluarPrueba, type FormaPago } from "./core";
import * as store from "./store";
import type { Espacio } from "./store";
import type { Rol } from "./roles";
import { registrarVentaCaja } from "./caja-store";
import { MAX_PEDIDOS_ABIERTOS, puedeCambiar, ventaDeEntrega, type EstadoPedido, type LineaPedido, type Pedido, type PedidoNuevo } from "./pedidos";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

const COLUMNAS = "id,cliente,lineas,total,anticipo,estado,entrega_para,nota,venta_id,origen,registrado_por,created_at,entregado_at";
const aPedido = (r: Record<string, unknown>): Pedido => ({ ...(r as unknown as Pedido), total: Number(r.total), anticipo: Number(r.anticipo), lineas: Array.isArray(r.lineas) ? r.lineas as LineaPedido[] : [] });

/** Abiertos (apartado y listo) y, si se pide, los cerrados de los últimos `dias`. */
export async function listarPedidos(espacioId: string, opciones: { cerradosDias?: number } = {}): Promise<Pedido[]> {
  const abiertos = await db().from("asistente_pedidos").select(COLUMNAS).eq("espacio_id", espacioId).in("estado", ["apartado", "listo"]).order("created_at").limit(MAX_PEDIDOS_ABIERTOS);
  if (abiertos.error) throw new Error("asistente_pedidos_lectura");
  let cerrados: Record<string, unknown>[] = [];
  if (opciones.cerradosDias) {
    const r = await db().from("asistente_pedidos").select(COLUMNAS).eq("espacio_id", espacioId).in("estado", ["entregado", "cancelado"])
      .gte("updated_at", new Date(Date.now() - opciones.cerradosDias * 86_400_000).toISOString()).order("updated_at", { ascending: false }).limit(30);
    if (r.error) throw new Error("asistente_pedidos_lectura");
    cerrados = r.data ?? [];
  }
  return [...(abiertos.data ?? []), ...cerrados].map(aPedido);
}

/**
 * Aparta un pedido. No mueve inventario ni gasta movimientos de la prueba (eso pasa al entregar), pero el espacio
 * debe estar vigente. El anticipo entra como pago del cliente con el `venta_id` del pedido.
 */
export async function crearPedido(espacio: Espacio, numero: string, p: PedidoNuevo, origen: "caja" | "whatsapp"): Promise<{ ok: true; pedido: Pedido } | { ok: false; codigo: string }> {
  const estado = evaluarPrueba(espacio, await store.contarMovimientos(espacio.id));
  if (!estado.permitido && estado.motivo === "vencida") { await store.marcarVencido(espacio.id); return { ok: false, codigo: "bloqueado" }; }
  const { count, error } = await db().from("asistente_pedidos").select("id", { count: "exact", head: true }).eq("espacio_id", espacio.id).in("estado", ["apartado", "listo"]);
  if (error) throw new Error("asistente_pedidos_lectura");
  if ((count ?? 0) >= MAX_PEDIDOS_ABIERTOS) return { ok: false, codigo: "demasiados_pedidos" };

  const productos = await store.listarProductos(espacio.id);
  const porId = new Map(productos.map((x) => [x.id, x]));
  const lineas: LineaPedido[] = [];
  for (const l of p.lineas) {
    const prod = l.productoId ? porId.get(l.productoId) : undefined;
    if (l.productoId && !prod) return { ok: false, codigo: "producto_no_encontrado" };
    lineas.push({ productoId: prod?.id ?? null, nombre: prod?.nombre ?? l.nombre ?? "", unidad: prod?.unidad ?? l.unidad, cantidad: l.cantidad, precio: l.precio });
  }
  const ins = await db().from("asistente_pedidos").insert({
    espacio_id: espacio.id, cliente: p.cliente, lineas, total: p.total, anticipo: p.anticipo, entrega_para: p.entregaPara,
    nota: p.nota, origen, registrado_por: numero,
  }).select(COLUMNAS).single();
  if (ins.error || !ins.data) throw new Error("asistente_pedido_escritura");
  const pedido = aPedido(ins.data);
  if (p.anticipo > 0) {
    try { await store.insertarPago(espacio.id, p.cliente, p.anticipo, numero, { venta_id: pedido.venta_id, forma_pago: p.formaPago }); }
    catch (err) { await db().from("asistente_pedidos").delete().eq("id", pedido.id); throw err; }
  }
  return { ok: true, pedido };
}

/**
 * Cambia el estado. Entregar toma el pedido con un UPDATE condicional (dos clics no venden dos veces), registra la
 * venta con el mismo `venta_id` y, si la venta no entra (prueba sin cupo), lo regresa a como estaba.
 * Cancelar anula el anticipo (se da por devuelto): solo dueño, encargado o quien lo apartó.
 */
export async function cambiarPedido(espacio: Espacio, id: string, a: EstadoPedido, numero: string, rol: Rol, entrega: { pagoResto: boolean; formaPago: FormaPago } = { pagoResto: true, formaPago: "efectivo" }): Promise<{ ok: true; pedido: Pedido; debeAhora?: number | null } | { ok: false; codigo: string }> {
  const r = await db().from("asistente_pedidos").select(COLUMNAS).eq("espacio_id", espacio.id).eq("id", id).maybeSingle();
  if (r.error) throw new Error("asistente_pedidos_lectura");
  if (!r.data) return { ok: false, codigo: "pedido_no_encontrado" };
  const p = aPedido(r.data);
  if (!puedeCambiar(p.estado, a)) return { ok: false, codigo: "cambio_invalido" };
  if (a === "cancelado" && rol === "equipo" && p.registrado_por !== numero) return { ok: false, codigo: "sin_permiso_cancelar" };

  const ahora = new Date().toISOString();
  const marca = a === "listo" ? { listo_at: ahora } : a === "entregado" ? { entregado_at: ahora } : a === "cancelado" ? { cancelado_at: ahora } : {};
  const tomado = await db().from("asistente_pedidos").update({ estado: a, updated_at: ahora, ...marca }).eq("id", p.id).eq("estado", p.estado).select("id");
  if (tomado.error) throw new Error("asistente_pedido_escritura");
  if (!tomado.data?.length) return { ok: false, codigo: "cambio_invalido" };

  if (a === "entregado") {
    const productos = await store.listarProductos(espacio.id);
    const venta = ventaDeEntrega(p, entrega.pagoResto, entrega.formaPago, new Set(productos.map((x) => x.id)));
    const regresar = () => db().from("asistente_pedidos").update({ estado: p.estado, entregado_at: null, updated_at: ahora }).eq("id", p.id).eq("estado", "entregado");
    let res;
    try {
      res = await registrarVentaCaja(espacio, numero, venta, { ventaId: p.venta_id });
    } catch (err) {
      // Falló a medias: se anula lo que alcanzó a escribirse de esta entrega y el pedido regresa.
      await Promise.all([
        db().from("asistente_movimientos").update({ anulado_at: new Date().toISOString() }).eq("espacio_id", espacio.id).eq("venta_id", p.venta_id).is("anulado_at", null).gte("created_at", ahora),
        db().from("asistente_pagos").update({ anulado_at: new Date().toISOString() }).eq("espacio_id", espacio.id).eq("venta_id", p.venta_id).is("anulado_at", null).gte("created_at", ahora),
      ]);
      await regresar();
      throw err;
    }
    if (!res.ok) { await regresar(); return { ok: false, codigo: res.codigo }; }
    return { ok: true, pedido: { ...p, estado: a, entregado_at: ahora }, debeAhora: res.debeAhora };
  }
  if (a === "cancelado" && p.anticipo > 0) {
    const anula = await db().from("asistente_pagos").update({ anulado_at: ahora }).eq("espacio_id", espacio.id).eq("venta_id", p.venta_id).is("anulado_at", null);
    if (anula.error) throw new Error("asistente_pago_escritura");
  }
  return { ok: true, pedido: { ...p, estado: a } };
}
