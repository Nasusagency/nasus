import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { createServiceClient } from "@/lib/supabase/service";
import { aplicaRetencionResico } from "@/lib/facturacion/armar";
import { evaluarPrueba, normalizar } from "./core";
import { archivoFactura, cuentaFacturamaDe, facturarVenta, facturasDisponibles, lineasDeVenta, ventaFacturada, type CuentaFacturamaNegocio } from "./facturas-store";
import { revisarVenta, type ReceptorFactura, type Tarjeta } from "./factura-venta";
import { moduloActivo } from "./modulos";
import * as store from "./store";
import type { Espacio } from "./store";

/**
 * «¿Necesitas factura?»: el cliente del negocio pide su factura desde el enlace de su ticket, sin cuenta ni ayuda.
 * El enlace lleva el id de la venta firmado (HMAC): no se puede adivinar ni recorrer. La página solo muestra el negocio, el
 * folio, la fecha y el total; una venta ya facturada nunca enseña los datos fiscales ni deja bajar la factura.
 */
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const hmac = (texto: string): string | null => {
  const s = process.env.ADMIN_JWT_SECRET;
  return s ? createHmac("sha256", s).update(texto).digest("hex") : null;
};
const igual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** 32 hex del id de la venta + 20 hex de firma. */
export function codigoVenta(ventaId: string): string | null {
  const id = ventaId.replace(/-/g, "").toLowerCase(), f = hmac(`asistente-venta-factura:${id}`);
  return f && /^[0-9a-f]{32}$/.test(id) ? id + f.slice(0, 20) : null;
}
export function ventaDeCodigo(codigo: string): string | null {
  if (!/^[0-9a-f]{52}$/.test(codigo)) return null;
  const id = codigo.slice(0, 32), f = hmac(`asistente-venta-factura:${id}`);
  if (!f || !igual(codigo.slice(32), f.slice(0, 20))) return null;
  return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`;
}

/** Enlace (y QR) para una venta recién cobrada. Null si el negocio no factura o apagó el enlace. Nunca lanza. */
export async function enlaceFactura(espacioId: string, ventaId: string, conQr = true): Promise<{ enlace: string; qr: string | null } | null> {
  if (!facturasDisponibles()) return null;
  try {
    const cuenta = await cuentaFacturamaDe(espacioId), codigo = codigoVenta(ventaId);
    if (!codigo || !cuenta || cuenta.estado !== "conectada" || !cuenta.enlace) return null;
    const enlace = `${sitio()}/f/v/${codigo}`;
    return { enlace, qr: conQr ? await QRCode.toString(enlace, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null };
  } catch { return null; }
}

export type EstadoPublico = "lista" | "facturada" | "no_disponible" | "fuera_de_mes";
export interface VentaPublica { negocio: string; folio: number | null; fecha: string; total: number; estado: EstadoPublico; motivo: string | null; tarjeta: boolean; prueba: boolean; conCliente: boolean }
interface Abierta { espacio: Espacio; cuenta: CuentaFacturamaNegocio; ventaId: string; cliente: string | null; vista: VentaPublica }

async function abrir(codigo: string): Promise<Abierta | null> {
  const ventaId = ventaDeCodigo(codigo);
  if (!ventaId || !facturasDisponibles()) return null;
  const c = createServiceClient();
  if (!c) return null;
  const { data, error } = await c.from("asistente_movimientos").select("espacio_id,contraparte").eq("venta_id", ventaId).is("anulado_at", null).limit(1).maybeSingle();
  if (error || !data) return null;
  const espacio = await store.getEspacio(data.espacio_id as string);
  const cuenta = await cuentaFacturamaDe(espacio.id);
  if (!cuenta || cuenta.estado !== "conectada" || !cuenta.enlace || !moduloActivo(espacio.plan, espacio.modulos, "caja")) return null;
  const venta = await lineasDeVenta(espacio.id, { ventaId });
  if (!venta) return null;
  const rev = revisarVenta(venta.movs);
  const vigente = evaluarPrueba(espacio, 0).permitido;
  const facturada = await ventaFacturada(espacio.id, ventaId, cuenta.produccion);
  const estado: EstadoPublico = facturada ? "facturada" : rev.ok && vigente ? "lista" : !rev.ok && rev.codigo === "fuera_de_mes" ? "fuera_de_mes" : "no_disponible";
  return {
    espacio, cuenta, ventaId, cliente: (data.contraparte as string | null) ?? null,
    vista: {
      negocio: espacio.nombre, folio: venta.folio, fecha: venta.movs[0].created_at, total: venta.movs.reduce((s, m) => s + Math.round((m.monto ?? 0) * 100), 0) / 100,
      estado, motivo: rev.ok ? null : rev.codigo, tarjeta: rev.ok && rev.formaPago === "tarjeta", prueba: !cuenta.produccion, conCliente: !!data.contraparte,
    },
  };
}
export const ventaPublica = async (codigo: string): Promise<VentaPublica | null> => (await abrir(codigo).catch(() => null))?.vista ?? null;

const VIGENCIA_DESCARGA_MS = 3_600_000;
const firmaDescarga = (codigo: string, facturaId: string, exp: number) => hmac(`asistente-factura-descarga:${codigo}:${facturaId}:${exp}`)?.slice(0, 32) ?? null;

/** Timbra la factura que pidió el cliente. `recordar` guarda sus datos para la próxima (el negocio decide si le factura solo). */
export async function pedirFacturaPublica(codigo: string, receptor: ReceptorFactura, tarjeta: Tarjeta, recordar: boolean): Promise<{ ok: true; uuid: string; total: number; enviado: boolean; prueba: boolean; descarga: string | null } | { ok: false; codigo: string }> {
  const a = await abrir(codigo);
  if (!a) return { ok: false, codigo: "venta_no_encontrada" };
  if (a.vista.estado === "facturada") return { ok: false, codigo: "ya_facturada" };
  if (a.vista.estado !== "lista") return { ok: false, codigo: a.vista.motivo ?? "venta_no_encontrada" };
  if (!receptor.correo) return { ok: false, codigo: "correo_requerido" };
  // Con retención cambia lo que el cliente debió pagar: eso lo ve el negocio, no un formulario.
  if (aplicaRetencionResico(a.cuenta, receptor)) return { ok: false, codigo: "pedir_al_negocio" };
  const r = await facturarVenta(a.espacio, "cliente", { ventaId: a.ventaId }, receptor, tarjeta);
  if (!r.ok) return r;
  if (recordar && a.cliente) await guardarFiscal(a.espacio.id, a.cliente, receptor, { tarjeta, origen: "cliente" }).catch(() => undefined);
  const exp = Date.now() + VIGENCIA_DESCARGA_MS, f = firmaDescarga(codigo, r.factura.id, exp);
  return { ok: true, uuid: r.factura.uuid, total: r.factura.total, enviado: r.factura.enviado === true, prueba: !r.factura.produccion, descarga: f ? `${r.factura.id}.${exp}.${f}` : null };
}

/** PDF o XML durante la hora siguiente a pedirla, solo para quien la pidió. */
export async function archivoPublico(codigo: string, descarga: string, formato: "pdf" | "xml") {
  const [id, expTxt, f] = descarga.split("."), exp = Number(expTxt);
  if (!/^[0-9a-f-]{36}$/.test(id ?? "") || !Number.isFinite(exp) || exp < Date.now() || !f) return null;
  const esperado = firmaDescarga(codigo, id, exp);
  if (!esperado || !igual(f, esperado)) return null;
  const a = await abrir(codigo);
  if (!a) return null;
  const r = await archivoFactura(a.espacio, id, formato);
  return r.ok ? r : null;
}

// ── Clientes con factura ────────────────────────────────────────────────────

export interface Fiscal { id: string; cliente: string; rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; uso_cfdi: string; correo: string | null; tarjeta: Tarjeta; siempre: boolean; origen: "negocio" | "cliente" }
const COLS = "id,cliente,rfc,razon_social,regimen_fiscal,codigo_postal,uso_cfdi,correo,tarjeta,siempre,origen";
const base = () => { const c = createServiceClient(); if (!c) throw new Error("asistente_sin_base"); return c; };

export async function listarFiscales(espacioId: string): Promise<Fiscal[]> {
  const { data, error } = await base().from("asistente_fiscales").select(COLS).eq("espacio_id", espacioId).order("cliente").limit(500);
  if (error) throw new Error("factura_fiscales_lectura");
  return (data ?? []) as Fiscal[];
}

/**
 * Guarda los datos fiscales de un cliente del negocio. Lo que manda el propio cliente nunca pisa lo que ya guardó el
 * negocio ni enciende «facturarle siempre»: un enlace reenviado no debe desviar las próximas facturas.
 */
export async function guardarFiscal(espacioId: string, cliente: string, r: ReceptorFactura, o: { tarjeta: Tarjeta; origen: "negocio" | "cliente"; siempre?: boolean }): Promise<{ ok: true } | { ok: false; codigo: string }> {
  const nombre = cliente.replace(/\s+/g, " ").trim().slice(0, 120), clave = normalizar(nombre).slice(0, 120);
  if (!clave) return { ok: false, codigo: "cliente_requerido" };
  const fila = { espacio_id: espacioId, cliente_clave: clave, cliente: nombre, ...r, tarjeta: o.tarjeta, origen: o.origen, updated_at: new Date().toISOString() };
  if (o.origen === "cliente") {
    const { error } = await base().from("asistente_fiscales").upsert(fila, { onConflict: "espacio_id,cliente_clave", ignoreDuplicates: true });
    return error ? { ok: false, codigo: "factura_guardar" } : { ok: true };
  }
  const { error } = await base().from("asistente_fiscales").upsert({ ...fila, siempre: o.siempre === true }, { onConflict: "espacio_id,cliente_clave" });
  return error ? { ok: false, codigo: "factura_guardar" } : { ok: true };
}
export async function cambiarSiempre(espacioId: string, id: string, siempre: boolean): Promise<void> {
  const { error } = await base().from("asistente_fiscales").update({ siempre, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("id", id);
  if (error) throw new Error("factura_fiscales_guardar");
}
export async function borrarFiscal(espacioId: string, id: string): Promise<void> {
  const { error } = await base().from("asistente_fiscales").delete().eq("espacio_id", espacioId).eq("id", id);
  if (error) throw new Error("factura_fiscales_guardar");
}
export async function fiscalDe(espacioId: string, cliente: string): Promise<Fiscal | null> {
  const { data, error } = await base().from("asistente_fiscales").select(COLS).eq("espacio_id", espacioId).eq("cliente_clave", normalizar(cliente).slice(0, 120)).maybeSingle();
  if (error) throw new Error("factura_fiscales_lectura");
  return data as Fiscal | null;
}
