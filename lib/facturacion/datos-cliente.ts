import "server-only";
import { limpiarCliente } from "./armar";
import { tipoDeRfc } from "./validar";
import { cuentaNasus, db, comprobanteDeCuenta, archivoFactura, type Res } from "./store";

/**
 * Datos fiscales que llena el propio cliente: desde su tablero (membresía, por espacio) o desde el enlace de su pago
 * (por contacto). Cada quien tiene su fila: escribir el RFC de otro nunca cambia los datos ni el correo de ese otro.
 */
export type Dueno = { espacioId: string } | { contactId: string };
const col = (d: Dueno): [string, string] => ("espacioId" in d ? ["espacio_id", d.espacioId] : ["contact_id", d.contactId]);

export type MisDatos = { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; uso_cfdi: string; correo: string | null };
export async function leerDatosFiscales(d: Dueno): Promise<MisDatos | null> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) throw new Error("sin_base");
  const [c, v] = col(d);
  const { data, error } = await s.from("fact_clientes").select("rfc,razon_social,regimen_fiscal,codigo_postal,uso_cfdi,correo").eq("cuenta_id", cuenta).eq(c, v).maybeSingle();
  if (error) throw new Error("sin_base");
  return data as MisDatos | null;
}

export async function guardarDatosFiscales(d: Dueno, b: Record<string, unknown>): Promise<Res<null>> {
  if (typeof b.rfc === "string" && tipoDeRfc(b.rfc) === "generico") return { ok: false, codigo: "rfc_invalido" };
  const v = limpiarCliente(b);
  if (!v.ok) return v;
  if (!v.v.correo) return { ok: false, codigo: "correo_invalido" }; // ahí le llega la factura
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const [c, id] = col(d);
  const fila = { ...v.v, updated_at: new Date().toISOString() };
  const act = await s.from("fact_clientes").update(fila).eq("cuenta_id", cuenta).eq(c, id).select("id");
  if (act.error) return { ok: false, codigo: "error_guardar" };
  if (!act.data?.length) {
    const { error } = await s.from("fact_clientes").insert({ ...fila, cuenta_id: cuenta, [c]: id });
    if (error) return { ok: false, codigo: "error_guardar" };
  }
  // Lo que se quedó por un dato mal escrito vuelve a la fila (aún en plazo se factura; si no, lo ve una persona).
  await s.from("fact_cobros").update({ estado: "pendiente", motivo: null, updated_at: new Date().toISOString() }).eq("cuenta_id", cuenta).eq(c, id).eq("estado", "revisar").or("motivo.like.facturama_4%,motivo.like.factura_invalida%");
  return { ok: true, data: null };
}
/**
 * ¿Este contacto ya tiene facturas con sus datos? Entonces el enlace de pago ya no los puede cambiar: un enlace
 * reenviado no debe poder desviar sus próximas facturas a otro correo.
 */
export async function contactoYaFacturado(contactId: string): Promise<boolean> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return true;
  const { data, error } = await s.from("fact_clientes").select("id").eq("cuenta_id", cuenta).eq("contact_id", contactId).maybeSingle();
  if (error) return true;
  if (!data) return false;
  const { count, error: e2 } = await s.from("fact_comprobantes").select("id", { count: "exact", head: true }).eq("cliente_id", data.id).in("estado", ["timbrando", "timbrada", "cancelando"]);
  return !!e2 || (count ?? 0) > 0;
}
/** Quitar los datos: sus próximos pagos entran a la factura global. Las facturas ya hechas no cambian. */
export async function quitarDatosFiscales(d: Dueno): Promise<Res<null>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const [c, id] = col(d);
  // Con facturas emitidas la fila se conserva (respaldo fiscal) pero deja de estar ligada a la cuenta.
  const { data } = await s.from("fact_clientes").select("id").eq("cuenta_id", cuenta).eq(c, id).maybeSingle();
  if (!data) return { ok: true, data: null };
  const { count, error } = await s.from("fact_comprobantes").select("id", { count: "exact", head: true }).eq("cliente_id", data.id);
  if (error) return { ok: false, codigo: "sin_base" };
  const r = count ? await s.from("fact_clientes").update({ archivado_de: id, [c]: null, correo: null }).eq("id", data.id) : await s.from("fact_clientes").delete().eq("id", data.id);
  return r.error ? { ok: false, codigo: "error_guardar" } : { ok: true, data: null };
}

export type MiPago = { id: string; concepto: string; monto: number; moneda: string; pagado_at: string; estado: "facturado" | "en_proceso" | "en_global" | "devuelto"; factura: string | null };
/** Pagos del cliente con su factura, si la tiene. */
export async function misPagos(espacioId: string): Promise<MiPago[]> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return [];
  const { data } = await s.from("fact_cobros").select("id,concepto,monto,moneda,pagado_at,estado,comprobante_id").eq("cuenta_id", cuenta).eq("espacio_id", espacioId).order("pagado_at", { ascending: false }).limit(24);
  return (data ?? []).map((x) => ({ id: x.id as string, concepto: x.concepto as string, monto: Number(x.monto), moneda: x.moneda as string, pagado_at: x.pagado_at as string, estado: x.estado === "facturado" ? "facturado" : x.estado === "en_global" ? "en_global" : x.estado === "excluido" ? "devuelto" : "en_proceso", factura: x.estado === "facturado" ? (x.comprobante_id as string) : null }));
}
/** PDF o XML de una factura SOLO si es de un cobro de ese espacio (nunca la global ni la de otro). */
export async function archivoDeMiPago(espacioId: string, cobroId: string, formato: "pdf" | "xml"): Promise<Res<{ bytes: Buffer; nombre: string }>> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return { ok: false, codigo: "sin_base" };
  const { data } = await s.from("fact_cobros").select("comprobante_id").eq("cuenta_id", cuenta).eq("espacio_id", espacioId).eq("id", cobroId).eq("estado", "facturado").maybeSingle();
  if (!data?.comprobante_id) return { ok: false, codigo: "no_encontrado" };
  const c = await comprobanteDeCuenta(data.comprobante_id as string);
  return c && c.origen === "cobro" ? archivoFactura(c.id, formato) : { ok: false, codigo: "no_encontrado" };
}
