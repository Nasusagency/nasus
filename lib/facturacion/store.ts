import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { aCuerpoFacturama } from "./cfdi";
import { armarFactura, type ClienteFila, type EmisorFila, type Linea, type ProductoFila } from "./armar";
import { cancelarCfdi, descargarCfdi, timbrarCfdi } from "./facturama";

/**
 * Persistencia de facturación (tablas `fact_*`, migración 0076). Solo service role; todo filtrado por la cuenta.
 * Fase 2: una sola cuenta, la de Nasus (`espacio_id` nulo). Errores: solo códigos, nunca RFC ni razón social en consola.
 */
type Res<T> = { ok: true; data: T } | { ok: false; codigo: string };
const db = () => createServiceClient();

export async function cuentaNasus(): Promise<string | null> {
  const s = db();
  if (!s) return null;
  const { data } = await s.from("fact_cuentas").select("id").is("espacio_id", null).order("created_at").limit(1).maybeSingle();
  if (data?.id) return data.id as string;
  const { data: nueva, error } = await s.from("fact_cuentas").insert({ nombre: "Nasus" }).select("id").single();
  if (error) { console.error(`[facturacion] cuenta_${error.code ?? "error"}`); return null; }
  return nueva.id as string;
}

export type Comprobante = {
  id: string; estado: string; serie: string | null; folio: string | null; uuid_sat: string | null; total: number; subtotal: number;
  iva_trasladado: number; retenciones: number; forma_pago: string; metodo_pago: string; error_codigo: string | null;
  timbrada_at: string | null; cancelada_at: string | null; created_at: string; cliente: { razon_social: string; rfc: string } | null;
};

export async function leerFacturacion() {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return null;
  const [e, c, p, f] = await Promise.all([
    s.from("fact_emisores").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,serie,csd_estado").eq("cuenta_id", cuenta).order("created_at").limit(1).maybeSingle(),
    s.from("fact_clientes").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,uso_cfdi,correo").eq("cuenta_id", cuenta).order("razon_social").limit(500),
    s.from("fact_productos").select("id,descripcion,clave_prod_serv,clave_unidad,precio_sin_iva,objeto_imp,iva_tasa").eq("cuenta_id", cuenta).eq("activo", true).order("descripcion").limit(500),
    s.from("fact_comprobantes").select("id,estado,serie,folio,uuid_sat,total,subtotal,iva_trasladado,retenciones,forma_pago,metodo_pago,error_codigo,timbrada_at,cancelada_at,created_at,cliente:fact_clientes(razon_social,rfc)").eq("cuenta_id", cuenta).order("created_at", { ascending: false }).limit(100),
  ]);
  return {
    emisor: e.data as (EmisorFila & { id: string; csd_estado: string }) | null,
    clientes: (c.data ?? []) as (ClienteFila & { id: string; correo: string | null })[],
    productos: (p.data ?? []).map((x) => ({ ...x, precio_sin_iva: Number(x.precio_sin_iva), iva_tasa: x.iva_tasa === null ? null : Number(x.iva_tasa) })) as ProductoFila[],
    comprobantes: (f.data ?? []).map((x) => ({ ...x, cliente: Array.isArray(x.cliente) ? x.cliente[0] ?? null : x.cliente })) as unknown as Comprobante[],
  };
}

export async function guardarEmisor(v: EmisorFila): Promise<Res<null>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const { data: actual } = await s.from("fact_emisores").select("id").eq("cuenta_id", cuenta).order("created_at").limit(1).maybeSingle();
  const { error } = actual
    ? await s.from("fact_emisores").update(v).eq("id", actual.id).eq("cuenta_id", cuenta)
    : await s.from("fact_emisores").insert({ ...v, cuenta_id: cuenta });
  if (error) { console.error(`[facturacion] emisor_${error.code ?? "error"}`); return { ok: false, codigo: "error_guardar" }; }
  return { ok: true, data: null };
}

export async function crearCliente(v: ClienteFila & { correo: string | null }): Promise<Res<null>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  // Mismo RFC = mismo cliente: se actualizan sus datos (la constancia pudo cambiar).
  const { error } = await s.from("fact_clientes").upsert({ ...v, cuenta_id: cuenta }, { onConflict: "cuenta_id,rfc" });
  if (error) { console.error(`[facturacion] cliente_${error.code ?? "error"}`); return { ok: false, codigo: "error_guardar" }; }
  return { ok: true, data: null };
}

export async function crearProducto(v: Omit<ProductoFila, "id">): Promise<Res<null>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const { error } = await s.from("fact_productos").insert({ ...v, cuenta_id: cuenta });
  if (error) { console.error(`[facturacion] producto_${error.code ?? "error"}`); return { ok: false, codigo: "error_guardar" }; }
  return { ok: true, data: null };
}

export async function archivarProducto(id: string): Promise<Res<null>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const { error } = await s.from("fact_productos").update({ activo: false }).eq("id", id).eq("cuenta_id", cuenta);
  return error ? { ok: false, codigo: "error_guardar" } : { ok: true, data: null };
}

/**
 * Crea la factura y la timbra. Guarda primero la fila en `timbrando` con lo que se va a mandar (evidencia) y
 * solo después llama al PAC: si la llamada muere a medias, la fila queda en `timbrando` y NO se reintenta a ciegas
 * (habría que revisar en Facturama si sí se timbró). Un error claro del PAC la deja en `error` con su código.
 */
export async function emitirFactura(args: { clienteId: string; lineas: Linea[]; formaPago: string; metodoPago: "PUE" | "PPD"; retenerIsr: boolean }): Promise<Res<{ id: string; uuid: string }>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const [{ data: emisor }, { data: cliente }, { data: productos }] = await Promise.all([
    s.from("fact_emisores").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,serie").eq("cuenta_id", cuenta).order("created_at").limit(1).maybeSingle(),
    s.from("fact_clientes").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,uso_cfdi").eq("cuenta_id", cuenta).eq("id", args.clienteId).maybeSingle(),
    s.from("fact_productos").select("id,descripcion,clave_prod_serv,clave_unidad,precio_sin_iva,objeto_imp,iva_tasa").eq("cuenta_id", cuenta).in("id", args.lineas.map((l) => l.productoId)),
  ]);
  if (!emisor) return { ok: false, codigo: "sin_emisor" };
  if (!cliente) return { ok: false, codigo: "cliente_no_encontrado" };
  if (!args.lineas.length) return { ok: false, codigo: "sin_conceptos" };

  let cuerpo: Record<string, unknown>, totales: ReturnType<typeof aCuerpoFacturama>["totales"];
  try {
    const factura = armarFactura({
      emisor: emisor as EmisorFila, cliente: cliente as ClienteFila,
      productos: (productos ?? []).map((p) => ({ ...p, precio_sin_iva: Number(p.precio_sin_iva), iva_tasa: p.iva_tasa === null ? null : Number(p.iva_tasa) })) as ProductoFila[],
      lineas: args.lineas, formaPago: args.formaPago, metodoPago: args.metodoPago, retenerIsr: args.retenerIsr,
    });
    ({ cuerpo, totales } = aCuerpoFacturama(factura));
  } catch (e) {
    return { ok: false, codigo: e instanceof Error ? e.message : "factura_invalida" };
  }

  const { data: fila, error } = await s.from("fact_comprobantes").insert({
    cuenta_id: cuenta, emisor_id: emisor.id, cliente_id: cliente.id, tipo: "I", estado: "timbrando", serie: emisor.serie,
    forma_pago: args.formaPago, metodo_pago: args.metodoPago, subtotal: totales.subtotal, descuento: totales.descuento,
    iva_trasladado: totales.trasladado, retenciones: totales.retenido, total: totales.total, conceptos: cuerpo.Items as unknown[],
    origen: "manual", created_by: "admin",
  }).select("id").single();
  if (error || !fila) { console.error(`[facturacion] comprobante_${error?.code ?? "error"}`); return { ok: false, codigo: "error_guardar" }; }

  const r = await timbrarCfdi(cuerpo);
  if (!r.ok) {
    // 4xx = Facturama lo rechazó (no se timbró). Red/5xx = no sabemos: queda en `timbrando` para revisarlo a mano.
    if (r.status >= 400 && r.status < 500 || r.codigo === "facturama_sin_llaves") {
      await s.from("fact_comprobantes").update({ estado: "error", error_codigo: r.codigo, updated_at: new Date().toISOString() }).eq("id", fila.id);
    } else {
      await s.from("fact_comprobantes").update({ error_codigo: r.codigo, updated_at: new Date().toISOString() }).eq("id", fila.id);
    }
    return { ok: false, codigo: r.codigo };
  }
  await s.from("fact_comprobantes").update({
    estado: "timbrada", uuid_sat: r.data.uuid, facturama_id: r.data.id, folio: r.data.folio ?? null, serie: r.data.serie ?? emisor.serie,
    timbrada_at: r.data.fechaTimbrado ? new Date(r.data.fechaTimbrado).toISOString() : new Date().toISOString(), error_codigo: null, updated_at: new Date().toISOString(),
  }).eq("id", fila.id);
  return { ok: true, data: { id: fila.id, uuid: r.data.uuid } };
}

async function comprobanteDeCuenta(id: string) {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await s.from("fact_comprobantes").select("id,estado,facturama_id,uuid_sat").eq("cuenta_id", cuenta).eq("id", id).maybeSingle();
  return data;
}

export async function cancelarFactura(id: string, motivo: string, uuidSustituto?: string): Promise<Res<null>> {
  if (!["01", "02", "03", "04"].includes(motivo)) return { ok: false, codigo: "motivo_invalido" };
  const c = await comprobanteDeCuenta(id);
  if (!c || c.estado !== "timbrada" || !c.facturama_id) return { ok: false, codigo: "no_cancelable" };
  const r = await cancelarCfdi(c.facturama_id, motivo as "01" | "02" | "03" | "04", uuidSustituto);
  if (!r.ok) return { ok: false, codigo: r.codigo };
  // Si el receptor debe aceptar la cancelación, Facturama la deja «en proceso»: solo se marca cancelada si lo confirma.
  const estado = (r.data.estado ?? "").toLowerCase();
  if (estado && !estado.includes("cancel")) return { ok: false, codigo: `cancelacion_${estado.replace(/[^a-z]/g, "").slice(0, 30) || "pendiente"}` };
  await db()!.from("fact_comprobantes").update({ estado: "cancelada", cancelacion_motivo: motivo, cancelada_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", c.id);
  return { ok: true, data: null };
}

export async function archivoFactura(id: string, formato: "xml" | "pdf"): Promise<Res<{ bytes: Buffer; nombre: string }>> {
  const c = await comprobanteDeCuenta(id);
  if (!c?.facturama_id || !c.uuid_sat) return { ok: false, codigo: "no_encontrado" };
  const r = await descargarCfdi(c.facturama_id, formato);
  if (!r.ok) return { ok: false, codigo: r.codigo };
  return { ok: true, data: { bytes: Buffer.from(r.data.base64, "base64"), nombre: `${c.uuid_sat}.${formato}` } };
}
