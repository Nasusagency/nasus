import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { aCuerpoFacturama } from "./cfdi";
import { armarFactura, type ClienteFila, type EmisorFila, type Linea, type ProductoFila } from "./armar";
import type { TotalesCfdi } from "./calculo";
import { acuseCancelacion, cancelarCfdi, descargarCfdi, enviarCfdiCorreo, facturamaConfigurado, facturamaEsSandbox, timbrarCfdi } from "./facturama";
import { leerCancelacion, ordenDe, type EstadoCancelacion, type ItemGuardado } from "./reglas";

/**
 * Persistencia de facturación (tablas `fact_*`, migración 0076). Solo service role; todo filtrado por la cuenta.
 * Una sola cuenta, la de Nasus (`espacio_id` nulo). La parte automática vive en `motor.ts`. Errores: solo códigos, nunca RFC ni razón social en consola.
 */
export type Res<T> = { ok: true; data: T } | { ok: false; codigo: string };
export const db = () => createServiceClient();
export type Db = NonNullable<ReturnType<typeof createServiceClient>>;
export const CAMPOS_CLIENTE = "id,rfc,razon_social,regimen_fiscal,codigo_postal,uso_cfdi,correo,residencia_fiscal,espacio_id,contact_id";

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
  timbrada_at: string | null; cancelada_at: string | null; created_at: string; cliente: { razon_social: string; rfc: string; correo: string | null } | null;
  tipo: "I" | "E" | "P"; origen: string; produccion: boolean; periodo: string | null; parcialidad: number | null; relacionado_id: string | null; enviada_at: string | null; cancelacion_pedida_at: string | null;
};

export async function leerFacturacion() {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return null;
  const [e, c, p, f] = await Promise.all([
    s.from("fact_emisores").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,serie,csd_estado").eq("cuenta_id", cuenta).order("created_at").limit(1).maybeSingle(),
    s.from("fact_clientes").select(CAMPOS_CLIENTE).eq("cuenta_id", cuenta).is("archivado_de", null).order("razon_social").limit(500),
    s.from("fact_productos").select("id,descripcion,clave_prod_serv,clave_unidad,precio_sin_iva,objeto_imp,iva_tasa").eq("cuenta_id", cuenta).eq("activo", true).order("descripcion").limit(500),
    s.from("fact_comprobantes").select("id,estado,tipo,origen,produccion,periodo,parcialidad,relacionado_id,serie,folio,uuid_sat,total,subtotal,iva_trasladado,retenciones,forma_pago,metodo_pago,error_codigo,timbrada_at,cancelada_at,cancelacion_pedida_at,enviada_at,created_at,cliente:fact_clientes(razon_social,rfc,correo)").eq("cuenta_id", cuenta).order("created_at", { ascending: false }).limit(100),
  ]);
  return {
    emisor: e.data as (EmisorFila & { id: string; csd_estado: string }) | null,
    clientes: (c.data ?? []) as unknown as (ClienteFila & { id: string; correo: string | null })[],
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
  // Mismo RFC = mismo cliente: se actualizan sus datos (la constancia pudo cambiar). Los que llenó el propio cliente
  // (con espacio o contacto) son filas aparte y no se tocan aquí. Los extranjeros comparten RFC: cada uno es una fila.
  const base = { ...v, updated_at: new Date().toISOString() };
  const { data: previo } = v.rfc === "XEXX010101000" ? { data: null }
    : await s.from("fact_clientes").select("id").eq("cuenta_id", cuenta).eq("rfc", v.rfc).is("espacio_id", null).is("contact_id", null).is("archivado_de", null).maybeSingle();
  const { error } = previo ? await s.from("fact_clientes").update(base).eq("id", previo.id) : await s.from("fact_clientes").insert({ ...base, cuenta_id: cuenta });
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

/** Lee emisor, ajustes y clientes: lo que necesita cualquier comprobante. */
export async function leerEmisor(s: Db, cuenta: string): Promise<(EmisorFila & { id: string }) | null> {
  const { data } = await s.from("fact_emisores").select("id,rfc,razon_social,regimen_fiscal,codigo_postal,serie").eq("cuenta_id", cuenta).order("created_at").limit(1).maybeSingle();
  return data as (EmisorFila & { id: string }) | null;
}
const ahora = () => new Date().toISOString();
const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type FilaNueva = {
  cuenta: string; emisorId: string; clienteId: string | null; tipo: "I" | "E" | "P"; serie: string | null; formaPago: string; metodoPago: "PUE" | "PPD";
  totales: Pick<TotalesCfdi, "subtotal" | "descuento" | "trasladado" | "retenido" | "total">; conceptos: unknown[]; receptor: Record<string, unknown>;
  origen: "manual" | "cobro" | "global" | "nota_credito" | "complemento"; origenRef: string; relacionadoId?: string; periodo?: string; parcialidad?: number; por: string;
};

/**
 * Único camino para timbrar. 1) Guarda la fila en `timbrando`; el índice único por origen impide dos comprobantes vivos
 * del mismo cobro, mes o intento. 2) `antes` liga lo que se está facturando. 3) Llama al PAC con un número de orden
 * propio. 4) Rechazo claro (4xx) → `error`, se puede repetir; red o 5xx → se queda en `timbrando` y `reconciliar` le
 * pregunta a Facturama por ese número de orden. Si se timbró pero aquí no se pudo guardar, también lo recupera.
 */
export async function timbrarFila(s: Db, f: FilaNueva, cuerpo: Record<string, unknown>, antes?: (id: string) => Promise<boolean>): Promise<Res<{ id: string; uuid: string }>> {
  if (!facturamaConfigurado()) return { ok: false, codigo: "facturama_sin_llaves" };
  const { data: fila, error } = await s.from("fact_comprobantes").insert({
    cuenta_id: f.cuenta, emisor_id: f.emisorId, cliente_id: f.clienteId, tipo: f.tipo, estado: "timbrando", serie: f.serie, produccion: !facturamaEsSandbox(),
    forma_pago: f.formaPago, metodo_pago: f.metodoPago, subtotal: f.totales.subtotal, descuento: f.totales.descuento, iva_trasladado: f.totales.trasladado,
    retenciones: f.totales.retenido, total: f.totales.total, conceptos: f.conceptos, receptor: f.receptor, origen: f.origen, origen_ref: f.origenRef,
    relacionado_id: f.relacionadoId ?? null, periodo: f.periodo ?? null, parcialidad: f.parcialidad ?? null, created_by: f.por,
  }).select("id").single();
  if (error || !fila) {
    if (error?.code === "23505") return { ok: false, codigo: "ya_timbrando" };
    console.error(`[facturacion] comprobante_${error?.code ?? "error"}`);
    return { ok: false, codigo: "error_guardar" };
  }
  const id = fila.id as string;
  if (antes && !(await antes(id).catch(() => false))) {
    await cerrarComprobante(s, id, "error", { error_codigo: "cobro_ocupado" });
    return { ok: false, codigo: "cobro_ocupado" };
  }
  const r = await timbrarCfdi({ ...cuerpo, OrderNumber: ordenDe(id) });
  if (!r.ok) {
    if (r.status >= 400 && r.status < 500 && r.status !== 408) { await cerrarComprobante(s, id, "error", { error_codigo: r.codigo }); return { ok: false, codigo: r.codigo }; }
    await s.from("fact_comprobantes").update({ error_codigo: r.codigo, updated_at: ahora() }).eq("id", id);
    return { ok: false, codigo: "en_revision" };
  }
  const guardada = await cerrarComprobante(s, id, "timbrada", {
    uuid_sat: r.data.uuid, facturama_id: r.data.id, folio: r.data.folio ?? null, ...(r.data.serie ? { serie: r.data.serie } : {}),
    timbrada_at: fechaIso(r.data.fechaTimbrado), error_codigo: null,
  });
  return guardada ? { ok: true, data: { id, uuid: r.data.uuid } } : { ok: false, codigo: "timbrada_sin_guardar" };
}
export const fechaIso = (f: string | undefined): string => { const t = f ? Date.parse(f) : NaN; return new Date(Number.isFinite(t) ? t : Date.now()).toISOString(); };

/**
 * Cambia el estado de un comprobante y lo refleja en sus cobros. Reintenta: perder el folio fiscal de algo ya timbrado
 * es lo peor que puede pasar aquí. Devuelve false si no se pudo guardar. Los comprobantes de prueba nunca tocan cobros.
 */
export async function cerrarComprobante(s: Db, id: string, estado: "timbrada" | "cancelada" | "cancelando" | "error", patch: Record<string, unknown> = {}): Promise<boolean> {
  type Cerrada = { origen: string; produccion: boolean; relacionado_id: string | null };
  let leida: Cerrada | undefined;
  for (let i = 0; i < 3 && !leida; i++) {
    if (i) await pausa(400 * i);
    const { data, error } = await s.from("fact_comprobantes").update({ estado, ...patch, updated_at: ahora() }).eq("id", id).select("origen,produccion,relacionado_id").maybeSingle();
    if (error) console.error(`[facturacion] cerrar_${error.code ?? "error"}`);
    leida = (data as Cerrada | null) ?? undefined;
  }
  const fila = leida;
  if (!fila) return false;
  if (!fila.produccion) return true;
  if (fila.origen === "cobro" || fila.origen === "global") {
    const motivoError = String(patch.error_codigo ?? "error").slice(0, 80);
    // Llaves mal o sin timbres no es culpa del cobro: vuelve a la fila y se reintenta solo en la siguiente revisión.
    const deLaCuenta = /_40[123]$/.test(motivoError) || motivoError === "no_se_timbro";
    const cambio = estado === "timbrada" ? { estado: fila.origen === "global" ? "en_global" : "facturado", motivo: null }
      : estado === "error" ? (fila.origen === "global" || deLaCuenta ? { estado: "pendiente", motivo: null, comprobante_id: null } : { estado: "revisar", motivo: motivoError, comprobante_id: null })
      : estado === "cancelada" ? { estado: "revisar", motivo: fila.origen === "global" ? "global_cancelada" : "factura_cancelada", comprobante_id: null } : null;
    if (cambio) {
      const { error } = await s.from("fact_cobros").update({ ...cambio, updated_at: ahora() }).eq("comprobante_id", id);
      if (error) console.error(`[facturacion] cobros_${error.code ?? "error"}`);
      // Un cobro devuelto completo cuya factura se canceló ya no se vuelve a facturar.
      if (estado === "cancelada" && !error) await excluirDevueltos(s);
    }
  }
  if (fila.origen === "nota_credito" && fila.relacionado_id && (estado === "timbrada" || estado === "cancelada")) await recalcularAcreditado(s, fila.relacionado_id);
  return true;
}
async function excluirDevueltos(s: Db) {
  const { data } = await s.from("fact_cobros").select("id,monto,devuelto").eq("estado", "revisar").in("motivo", ["factura_cancelada", "global_cancelada"]).gt("devuelto", 0).limit(200);
  const ids = (data ?? []).filter((c) => Number(c.devuelto) >= Number(c.monto)).map((c) => c.id as string);
  if (ids.length) await s.from("fact_cobros").update({ estado: "excluido", motivo: "devuelto", updated_at: ahora() }).in("id", ids);
}
async function recalcularAcreditado(s: Db, originalId: string) {
  const [{ data }, { data: orig }, { data: cobro }] = await Promise.all([
    s.from("fact_comprobantes").select("total").eq("relacionado_id", originalId).eq("tipo", "E").in("estado", ["timbrada", "cancelando"]),
    s.from("fact_comprobantes").select("total").eq("id", originalId).maybeSingle(),
    s.from("fact_cobros").select("id,devuelto,devuelto_previo").eq("comprobante_id", originalId).maybeSingle(),
  ]);
  if (!cobro) return;
  const suma = (data ?? []).reduce((n, x) => n + Math.round(Number(x.total) * 100), 0) / 100;
  // Con retención, la nota por el total suma menos que lo devuelto: si cubre toda la factura, queda cubierto todo.
  // Hay importes que con IVA no se pueden partir exactos y la nota difiere un centavo: también cuentan como cubiertos.
  const cubierto = Math.round((Number(cobro.devuelto_previo) + suma) * 100), devuelto = Math.round(Number(cobro.devuelto) * 100);
  const todo = (!!orig && suma >= Number(orig.total) - 0.01) || Math.abs(cubierto - devuelto) <= 1;
  await s.from("fact_cobros").update({ acreditado: todo ? Number(cobro.devuelto) : cubierto / 100, updated_at: ahora() }).eq("id", cobro.id);
}

/** Factura hecha a mano desde el panel. `intento` (uuid del formulario) evita timbrar dos veces por reintentar. */
export async function emitirFactura(args: { clienteId: string; lineas: Linea[]; formaPago: string; metodoPago: "PUE" | "PPD"; retenerIsr: boolean; intento: string; repetir?: boolean }): Promise<Res<{ id: string; uuid: string }>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const [emisor, { data: cliente }, { data: productos }] = await Promise.all([
    leerEmisor(s, cuenta),
    s.from("fact_clientes").select(CAMPOS_CLIENTE).eq("cuenta_id", cuenta).eq("id", args.clienteId).maybeSingle(),
    s.from("fact_productos").select("id,descripcion,clave_prod_serv,clave_unidad,precio_sin_iva,objeto_imp,iva_tasa").eq("cuenta_id", cuenta).in("id", args.lineas.map((l) => l.productoId)),
  ]);
  if (!emisor) return { ok: false, codigo: "sin_emisor" };
  if (!cliente) return { ok: false, codigo: "cliente_no_encontrado" };
  if (!args.lineas.length) return { ok: false, codigo: "sin_conceptos" };

  let cuerpo: Record<string, unknown>, totales: TotalesCfdi;
  try {
    ({ cuerpo, totales } = aCuerpoFacturama(armarFactura({
      emisor, cliente: cliente as unknown as ClienteFila,
      productos: (productos ?? []).map((p) => ({ ...p, precio_sin_iva: Number(p.precio_sin_iva), iva_tasa: p.iva_tasa === null ? null : Number(p.iva_tasa) })) as ProductoFila[],
      lineas: args.lineas, formaPago: args.formaPago, metodoPago: args.metodoPago, retenerIsr: args.retenerIsr,
    })));
  } catch (e) {
    return { ok: false, codigo: e instanceof Error ? e.message : "factura_invalida" };
  }
  if (!args.repetir) {
    const { data: igual, error } = await s.from("fact_comprobantes").select("id").eq("cuenta_id", cuenta).eq("cliente_id", args.clienteId).eq("total", totales.total).eq("tipo", "I")
      .eq("produccion", !facturamaEsSandbox()).in("estado", ["timbrando", "timbrada", "cancelando"]).gte("created_at", new Date(Date.now() - 86_400_000).toISOString()).limit(1);
    if (error) return { ok: false, codigo: "sin_base" };
    if (igual?.length) return { ok: false, codigo: "posible_duplicada" };
  }
  return timbrarFila(s, {
    cuenta, emisorId: emisor.id, clienteId: args.clienteId, tipo: "I", serie: emisor.serie, formaPago: args.formaPago, metodoPago: args.metodoPago,
    totales, conceptos: cuerpo.Items as unknown[], receptor: cuerpo.Receiver as Record<string, unknown>, origen: "manual", origenRef: args.intento, por: "admin",
  }, cuerpo);
}

export type FilaComprobante = {
  id: string; estado: string; tipo: string; origen: string; facturama_id: string | null; uuid_sat: string | null; produccion: boolean; serie: string | null; folio: string | null;
  metodo_pago: string; forma_pago: string; total: number; cliente_id: string | null; conceptos: ItemGuardado[]; cancelacion_pedida_at: string | null; emisor_id: string; receptor: Record<string, string> | null;
};
export async function comprobanteDeCuenta(id: string): Promise<FilaComprobante | null> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await s.from("fact_comprobantes").select("id,estado,tipo,origen,facturama_id,uuid_sat,produccion,serie,folio,metodo_pago,forma_pago,total,cliente_id,conceptos,cancelacion_pedida_at,emisor_id,receptor").eq("cuenta_id", cuenta).eq("id", id).maybeSingle();
  return data ? ({ ...data, total: Number(data.total) } as FilaComprobante) : null;
}
/** Las llaves de pruebas y de producción son distintas: un comprobante solo se consulta en el ambiente donde nació. */
export const mismoAmbiente = (c: Pick<FilaComprobante, "produccion">): boolean => c.produccion === !facturamaEsSandbox();

export async function cancelarFactura(id: string, motivo: string, uuidSustituto?: string): Promise<Res<{ enProceso: boolean }>> {
  if (!["01", "02", "03", "04"].includes(motivo)) return { ok: false, codigo: "motivo_invalido" };
  const s = db(), c = await comprobanteDeCuenta(id);
  if (!s || !c || c.estado !== "timbrada" || !c.facturama_id) return { ok: false, codigo: "no_cancelable" };
  if (!mismoAmbiente(c)) return { ok: false, codigo: "otro_ambiente" };
  const { count, error } = await s.from("fact_comprobantes").select("id", { count: "exact", head: true }).eq("relacionado_id", id).in("estado", ["timbrando", "timbrada", "cancelando"]);
  if (error) return { ok: false, codigo: "sin_base" };
  if (count) return { ok: false, codigo: "tiene_relacionadas" };
  // Primero se marca «cancelando»: si algo falla después, nadie la trata como vigente ni como cancelada.
  const { data: tomada } = await s.from("fact_comprobantes").update({ estado: "cancelando", cancelacion_motivo: motivo, cancelacion_pedida_at: ahora(), updated_at: ahora() }).eq("id", id).eq("estado", "timbrada").select("id");
  if (!tomada?.length) return { ok: false, codigo: "no_cancelable" };
  const r = await cancelarCfdi(c.facturama_id, motivo as "01" | "02" | "03" | "04", uuidSustituto);
  if (!r.ok) {
    if (r.status >= 400 && r.status < 500) { await cerrarComprobante(s, id, "timbrada", { cancelacion_motivo: null, cancelacion_pedida_at: null, error_codigo: `cancelar_${r.codigo}`.slice(0, 60) }); return { ok: false, codigo: r.codigo }; }
    return { ok: true, data: { enProceso: true } }; // no sabemos: la revisión diaria pregunta el estado real
  }
  return aplicarCancelacion(s, id, leerCancelacion(r.data.estado));
}
export async function aplicarCancelacion(s: Db, id: string, e: EstadoCancelacion): Promise<Res<{ enProceso: boolean }>> {
  if (e === "cancelada") { await cerrarComprobante(s, id, "cancelada", { cancelada_at: ahora(), error_codigo: null }); return { ok: true, data: { enProceso: false } }; }
  if (e === "rechazada") { await cerrarComprobante(s, id, "timbrada", { cancelacion_pedida_at: null, error_codigo: "cancelacion_rechazada" }); return { ok: false, codigo: "cancelacion_rechazada" }; }
  return { ok: true, data: { enProceso: true } };
}

/** Manda PDF y XML al correo guardado del cliente (lo envía Facturama). En pruebas nunca se manda nada. */
export async function enviarComprobante(id: string): Promise<Res<null>> {
  const s = db(), c = await comprobanteDeCuenta(id);
  if (!s || !c?.facturama_id || !c.cliente_id || c.estado !== "timbrada") return { ok: false, codigo: "no_encontrado" };
  if (!c.produccion || !mismoAmbiente(c)) return { ok: false, codigo: "otro_ambiente" };
  const { data } = await s.from("fact_clientes").select("correo").eq("id", c.cliente_id).maybeSingle();
  if (!data?.correo) return { ok: false, codigo: "sin_correo" };
  const { data: previo } = await s.from("fact_comprobantes").select("envio_intentos").eq("id", id).maybeSingle();
  const r = await enviarCfdiCorreo(c.facturama_id, data.correo as string);
  await s.from("fact_comprobantes").update({ envio_intentos: Number(previo?.envio_intentos ?? 0) + 1, ...(r.ok ? { enviada_at: ahora() } : {}) }).eq("id", id);
  return r.ok ? { ok: true, data: null } : { ok: false, codigo: "correo_no_enviado" };
}

export async function archivoFactura(id: string, formato: "xml" | "pdf" | "acuse"): Promise<Res<{ bytes: Buffer; nombre: string }>> {
  const c = await comprobanteDeCuenta(id);
  if (!c?.facturama_id || !c.uuid_sat || !mismoAmbiente(c) || (formato === "acuse" && c.estado !== "cancelada")) return { ok: false, codigo: "no_encontrado" };
  const r = formato === "acuse" ? await acuseCancelacion(c.facturama_id) : await descargarCfdi(c.facturama_id, formato);
  if (!r.ok) return { ok: false, codigo: r.codigo };
  return { ok: true, data: { bytes: Buffer.from(r.data.base64, "base64"), nombre: formato === "acuse" ? `acuse-${c.uuid_sat}.pdf` : `${c.uuid_sat}.${formato}` } };
}
