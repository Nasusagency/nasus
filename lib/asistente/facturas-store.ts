import "server-only";
/**
 * Caja, fase 3c: facturar una venta con la cuenta de Facturama DEL NEGOCIO. El negocio sube su CSD y sus
 * datos fiscales en el panel de Facturama (nunca pasan por Nasus); aquí solo se guardan, en Vault, el usuario
 * y la contraseña de su API, y en la tabla los datos fiscales públicos del emisor que devuelve Facturama.
 * Timbrar guarda la fila como «timbrando» ANTES de llamar al PAC: error 4xx → «error» (se puede reintentar);
 * red o 5xx → se queda «timbrando» y nunca se reintenta a ciegas (el dueño la libera tras revisar Facturama).
 * Errores: solo códigos, jamás RFC, razón social, correo ni credenciales en consola.
 */
import { createServiceClient } from "@/lib/supabase/service";
import { cancelarCfdi, descargarCfdi, enviarCfdiCorreo, perfilFacturama, timbrarCfdi, type CuentaFacturama } from "@/lib/facturacion/facturama";
import { estadoCfdi } from "@/lib/facturacion/facturama";
import { leerCancelacion } from "@/lib/facturacion/reglas";
import { NOTA_CAJA } from "./caja";
import type { FormaPago } from "./core";
import type { Espacio } from "./store";
import type { Rol } from "./roles";
import { armarFacturaVenta, perfilDeFacturama, revisarVenta, type EmisorNegocio, type ReceptorFactura, type Tarjeta, type TasaIva } from "./factura-venta";

/** Encendido a propósito: `ASISTENTE_FACTURAS=true`. */
export const facturasDisponibles = () => process.env.ASISTENTE_FACTURAS === "true";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}
const claveVault = (espacioId: string) => `${espacioId}:factura:cuenta`;

export interface CuentaFacturamaNegocio extends EmisorNegocio { produccion: boolean; estado: "conectada" | "con_error"; error: string | null }

export async function cuentaFacturamaDe(espacioId: string): Promise<CuentaFacturamaNegocio | null> {
  const { data, error } = await db().from("asistente_facturama_cuentas").select("rfc,razon_social,regimen_fiscal,codigo_postal,serie,iva,produccion,estado,error").eq("espacio_id", espacioId).maybeSingle();
  if (error) throw new Error("factura_cuenta_lectura");
  return data ? { ...(data as CuentaFacturamaNegocio), iva: Number(data.iva) as TasaIva } : null;
}

/** Comprueba las credenciales leyendo el perfil fiscal y guarda la cuenta (reemplaza la anterior). */
export async function conectarFacturama(espacioId: string, miembroId: string | null, c: CuentaFacturama, ajustes: { serie: string | null; iva: TasaIva }): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const r = await perfilFacturama(c);
  if (!r.ok) return { ok: false, codigo: r.status === 401 || r.status === 403 ? "facturama_credenciales" : r.codigo };
  const perfil = perfilDeFacturama(r.data);
  if (!perfil) return { ok: false, codigo: "facturama_perfil_incompleto" };
  // Primero la fila (si se borra en medio, el trigger se lleva el secreto) y luego Vault.
  const { error } = await db().from("asistente_facturama_cuentas").upsert({
    espacio_id: espacioId, ...perfil, serie: ajustes.serie, iva: ajustes.iva, produccion: c.produccion,
    conectado_por: miembroId, estado: "conectada", error: null, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("factura_cuenta_guardar");
  const v = await db().rpc("asistente_redes_token_guardar", { clave: claveVault(espacioId), token: JSON.stringify({ usuario: c.usuario, clave: c.clave }) });
  if (v.error) throw new Error("factura_vault");
  return { ok: true };
}

export async function ajustarFacturama(espacioId: string, ajustes: { serie: string | null; iva: TasaIva }): Promise<void> {
  const { error } = await db().from("asistente_facturama_cuentas").update({ serie: ajustes.serie, iva: ajustes.iva, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId);
  if (error) throw new Error("factura_cuenta_guardar");
}

export async function desconectarFacturama(espacioId: string): Promise<void> {
  const { error } = await db().from("asistente_facturama_cuentas").delete().eq("espacio_id", espacioId);
  if (error) throw new Error("factura_cuenta_borrar");
}

async function credDe(espacioId: string, produccion: boolean): Promise<CuentaFacturama | null> {
  const { data, error } = await db().rpc("asistente_redes_token_leer", { clave: claveVault(espacioId) });
  if (error || typeof data !== "string") return null;
  try {
    const j = JSON.parse(data) as { usuario?: string; clave?: string };
    return j.usuario && j.clave ? { usuario: j.usuario, clave: j.clave, produccion } : null;
  } catch { return null; }
}

const marcarCuentaError = (espacioId: string, codigo: string) =>
  db().from("asistente_facturama_cuentas").update({ estado: "con_error", error: codigo.slice(0, 60), updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).then(() => undefined, () => undefined);

export interface FacturaResumen { id: string; ventaId: string; estado: "timbrando" | "timbrada" | "cancelando" | "error" | "cancelada"; uuid: string | null; total: number | null; rfc: string; folioVenta: number | null; creada: string }

/** Facturas de esas ventas (la más reciente por venta) para marcarlas en el corte. */
export async function facturasDeVentas(espacioId: string, ventaIds: string[]): Promise<Record<string, FacturaResumen>> {
  const out: Record<string, FacturaResumen> = {};
  for (let i = 0; i < ventaIds.length; i += 200) {
    const { data, error } = await db().from("asistente_facturas").select("id,venta_id,estado,uuid,total,rfc,folio_venta,created_at").eq("espacio_id", espacioId).in("venta_id", ventaIds.slice(i, i + 200)).order("created_at", { ascending: true });
    if (error) throw new Error("factura_lectura");
    for (const f of data ?? []) out[f.venta_id as string] = { id: f.id, ventaId: f.venta_id, estado: f.estado, uuid: f.uuid, total: f.total == null ? null : Number(f.total), rfc: f.rfc, folioVenta: f.folio_venta, creada: f.created_at };
  }
  return out;
}

/** ¿La venta tiene una factura viva? (para no cancelar la venta sin cancelar antes la factura). */
export async function ventaFacturada(espacioId: string, ventaId: string): Promise<boolean> {
  const { count, error } = await db().from("asistente_facturas").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).eq("venta_id", ventaId).in("estado", ["timbrando", "timbrada", "cancelando"]);
  if (error) throw new Error("factura_lectura");
  return (count ?? 0) > 0;
}

type Ref = { ventaId: string } | { folio: number };

/** Lee las líneas de caja de una venta (por id o por folio), sin anular, con nombre y unidad del producto. */
async function lineasDeVenta(espacioId: string, ref: Ref) {
  let q = db().from("asistente_movimientos").select("producto_id,cantidad,monto,forma_pago,created_at,venta_id,folio").eq("espacio_id", espacioId).eq("tipo", "salida").eq("nota", NOTA_CAJA).is("anulado_at", null).limit(100);
  q = "ventaId" in ref ? q.eq("venta_id", ref.ventaId) : q.eq("folio", ref.folio);
  const { data, error } = await q;
  if (error) throw new Error("factura_venta_lectura");
  const movs = (data ?? []) as Array<{ producto_id: string; cantidad: number; monto: number | null; forma_pago: FormaPago | null; created_at: string; venta_id: string | null; folio: number | null }>;
  if (!movs.length || !movs[0].venta_id || movs.some((m) => m.venta_id !== movs[0].venta_id)) return null;
  const ids = [...new Set(movs.map((m) => m.producto_id))];
  const p = await db().from("asistente_productos").select("id,nombre,unidad").eq("espacio_id", espacioId).in("id", ids);
  if (p.error) throw new Error("factura_venta_lectura");
  const porId = new Map((p.data ?? []).map((x) => [x.id as string, x as { nombre: string; unidad: string }]));
  return {
    ventaId: movs[0].venta_id, folio: movs[0].folio,
    movs: movs.map((m) => ({ ...m, cantidad: Number(m.cantidad), monto: m.monto == null ? null : Number(m.monto) })),
    lineas: movs.map((m) => ({ descripcion: porId.get(m.producto_id)?.nombre ?? "Producto", unidad: porId.get(m.producto_id)?.unidad ?? "pieza", cantidad: Number(m.cantidad), monto: m.monto == null ? null : Number(m.monto) })),
  };
}

export type ResultadoFactura = { ok: true; factura: { id: string; uuid: string; total: number; totalVenta: number; retencion: boolean; enviado: boolean | null; produccion: boolean } } | { ok: false; codigo: string };

/** Factura una venta de caja pagada del mes en curso. `numero` = quien la pide (miembro del espacio). */
export async function facturarVenta(espacio: Espacio, numero: string, ref: Ref, receptor: ReceptorFactura, tarjeta: Tarjeta): Promise<ResultadoFactura> {
  const cuenta = await cuentaFacturamaDe(espacio.id);
  if (!cuenta) return { ok: false, codigo: "sin_cuenta" };
  if (cuenta.estado !== "conectada") return { ok: false, codigo: "cuenta_con_error" };
  const venta = await lineasDeVenta(espacio.id, ref);
  if (!venta) return { ok: false, codigo: "venta_no_encontrada" };
  const rev = revisarVenta(venta.movs);
  if (!rev.ok) return rev;
  if (await ventaFacturada(espacio.id, venta.ventaId)) return { ok: false, codigo: "ya_facturada" };

  let armada: ReturnType<typeof armarFacturaVenta>;
  try {
    armada = armarFacturaVenta({ emisor: cuenta, receptor, lineas: venta.lineas, formaPago: rev.formaPago, tarjeta });
  } catch (e) {
    return { ok: false, codigo: e instanceof Error ? e.message.slice(0, 60) : "factura_invalida" };
  }
  const cred = await credDe(espacio.id, cuenta.produccion);
  if (!cred) { await marcarCuentaError(espacio.id, "factura_vault"); return { ok: false, codigo: "cuenta_con_error" }; }

  const ins = await db().from("asistente_facturas").insert({
    espacio_id: espacio.id, venta_id: venta.ventaId, folio_venta: venta.folio, rfc: receptor.rfc, razon_social: receptor.razon_social,
    regimen_fiscal: receptor.regimen_fiscal, codigo_postal: receptor.codigo_postal, uso_cfdi: receptor.uso_cfdi,
    total: armada.total, produccion: cuenta.produccion, creado_por: numero,
  }).select("id").single();
  if (ins.error) return { ok: false, codigo: ins.error.code === "23505" ? "ya_facturada" : "factura_guardar" };
  const id = ins.data.id as string;
  const ahora = () => new Date().toISOString();

  const t = await timbrarCfdi(armada.cuerpo, cred);
  if (!t.ok) {
    if (t.status === 401 || t.status === 403) await marcarCuentaError(espacio.id, "facturama_credenciales");
    // Rechazo claro (4xx): se puede corregir y reintentar. Red o 5xx: quizá sí timbró; no se reintenta a ciegas.
    if (t.status >= 400 && t.status < 500) {
      await db().from("asistente_facturas").update({ estado: "error", error: t.codigo.slice(0, 80), updated_at: ahora() }).eq("id", id);
      return { ok: false, codigo: t.status === 401 || t.status === 403 ? "facturama_credenciales" : t.codigo };
    }
    await db().from("asistente_facturas").update({ error: t.codigo.slice(0, 80), updated_at: ahora() }).eq("id", id);
    return { ok: false, codigo: "ya_timbrando" };
  }
  // Ya está timbrada ante el SAT: guardarla se reintenta. Si aun así falla, la fila sigue «timbrando» y nadie la repite.
  let guardada = false;
  for (let i = 0; i < 3 && !guardada; i++) {
    if (i) await new Promise((r) => setTimeout(r, 400 * i));
    guardada = !(await db().from("asistente_facturas").update({ estado: "timbrada", facturama_id: t.data.id, uuid: t.data.uuid, total: t.data.total ?? armada.total, error: null, updated_at: ahora() }).eq("id", id)).error;
  }
  if (!guardada) { console.error("[asistente/facturas] factura_guardar_timbrada"); return { ok: false, codigo: "timbrada_sin_guardar" }; }
  let enviado: boolean | null = null;
  if (receptor.correo) enviado = (await enviarCfdiCorreo(t.data.id, receptor.correo, cred)).ok;
  return { ok: true, factura: { id, uuid: t.data.uuid, total: t.data.total ?? armada.total, totalVenta: armada.totalVenta, retencion: armada.retencion, enviado, produccion: cuenta.produccion } };
}

async function facturaDe(espacioId: string, id: string) {
  const { data, error } = await db().from("asistente_facturas").select("id,estado,facturama_id,produccion,creado_por,updated_at").eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  if (error) throw new Error("factura_lectura");
  return data as { id: string; estado: string; facturama_id: string | null; produccion: boolean; creado_por: string; updated_at: string } | null;
}

/** Cancela ante el SAT (02 = con errores sin relación, 03 = la venta no se llevó a cabo). Dueño o encargado. */
export async function cancelarFactura(espacio: Espacio, id: string, motivo: "02" | "03", rol: Rol): Promise<{ ok: true; estado: string | null } | { ok: false; codigo: string }> {
  if (rol === "equipo") return { ok: false, codigo: "sin_permiso_cancelar" };
  const f = await facturaDe(espacio.id, id);
  if (!f) return { ok: false, codigo: "factura_no_encontrada" };
  if (f.estado !== "timbrada" || !f.facturama_id) return { ok: false, codigo: "no_cancelable" };
  const cred = await credDe(espacio.id, f.produccion);
  if (!cred) return { ok: false, codigo: "cuenta_con_error" };
  // Primero «cancelando»: mientras el SAT (o el cliente) no confirme, la venta sigue facturada y no se puede repetir.
  const toma = await db().from("asistente_facturas").update({ estado: "cancelando", updated_at: new Date().toISOString() }).eq("id", id).eq("estado", "timbrada").select("id");
  if (toma.error) throw new Error("factura_guardar");
  if (!toma.data?.length) return { ok: false, codigo: "no_cancelable" };
  const r = await cancelarCfdi(f.facturama_id, motivo, undefined, cred);
  if (!r.ok) {
    if (r.status < 400 || r.status >= 500) return { ok: true, estado: "cancelando" }; // no sabemos: se consulta después
    await pasarDeCancelando(id, "timbrada");
    return { ok: false, codigo: r.codigo };
  }
  return aplicarEstado(id, leerCancelacion(r.data.estado));
}

async function pasarDeCancelando(id: string, estado: "timbrada" | "cancelada") {
  const ahora = new Date().toISOString();
  const { error } = await db().from("asistente_facturas").update({ estado, updated_at: ahora, ...(estado === "cancelada" ? { cancelada_at: ahora } : {}) }).eq("id", id).eq("estado", "cancelando");
  if (error) throw new Error("factura_guardar");
}
async function aplicarEstado(id: string, e: ReturnType<typeof leerCancelacion>): Promise<{ ok: true; estado: string | null } | { ok: false; codigo: string }> {
  if (e === "cancelada") { await pasarDeCancelando(id, "cancelada"); return { ok: true, estado: "cancelada" }; }
  if (e === "rechazada") { await pasarDeCancelando(id, "timbrada"); return { ok: false, codigo: "cancelacion_rechazada" }; }
  return { ok: true, estado: "cancelando" };
}

/** Pregunta a Facturama cómo va una cancelación que espera respuesta del cliente. Si a los 10 días sigue vigente, no procedió. */
export async function revisarCancelacion(espacio: Espacio, id: string): Promise<{ ok: true; estado: string | null } | { ok: false; codigo: string }> {
  const f = await facturaDe(espacio.id, id);
  if (!f?.facturama_id || f.estado !== "cancelando") return { ok: false, codigo: "factura_no_encontrada" };
  const cred = await credDe(espacio.id, f.produccion);
  if (!cred) return { ok: false, codigo: "cuenta_con_error" };
  const r = await estadoCfdi(f.facturama_id, cred);
  if (!r.ok) return { ok: false, codigo: r.codigo };
  const e = leerCancelacion(r.data.estado);
  return aplicarEstado(id, e === "en_proceso" && Date.now() - Date.parse(f.updated_at) > 10 * 86_400_000 ? "rechazada" : e);
}

/** Una factura atorada en «timbrando» (> 10 min) pasa a «error» para reintentar. Solo el dueño, tras revisar Facturama. */
export async function liberarFactura(espacio: Espacio, id: string, rol: Rol): Promise<{ ok: true } | { ok: false; codigo: string }> {
  if (rol !== "dueno") return { ok: false, codigo: "sin_permiso_factura" };
  const f = await facturaDe(espacio.id, id);
  if (!f) return { ok: false, codigo: "factura_no_encontrada" };
  if (f.estado !== "timbrando" || Date.now() - Date.parse(f.updated_at) < 10 * 60_000) return { ok: false, codigo: "no_liberable" };
  const { error } = await db().from("asistente_facturas").update({ estado: "error", error: "liberada_por_dueno", updated_at: new Date().toISOString() }).eq("id", id).eq("estado", "timbrando");
  if (error) throw new Error("factura_guardar");
  return { ok: true };
}

/** PDF o XML de la factura, bajado de Facturama al momento (no se guarda). */
export async function archivoFactura(espacio: Espacio, id: string, formato: "pdf" | "xml"): Promise<{ ok: true; base64: string; uuid: string | null } | { ok: false; codigo: string }> {
  const { data, error } = await db().from("asistente_facturas").select("facturama_id,produccion,uuid,estado").eq("espacio_id", espacio.id).eq("id", id).maybeSingle();
  if (error) throw new Error("factura_lectura");
  if (!data?.facturama_id || !["timbrada", "cancelando", "cancelada"].includes(data.estado)) return { ok: false, codigo: "factura_no_encontrada" };
  const cred = await credDe(espacio.id, data.produccion);
  if (!cred) return { ok: false, codigo: "cuenta_con_error" };
  const r = await descargarCfdi(data.facturama_id, formato, cred);
  return r.ok ? { ok: true, base64: r.data.base64, uuid: data.uuid } : { ok: false, codigo: r.codigo };
}
