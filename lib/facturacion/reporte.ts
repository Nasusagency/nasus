import "server-only";
import { escribirXlsx, type Celda } from "@/lib/excel/escribir";
import { leerTodo } from "@/lib/supabase/paginar";
import { MOTIVOS_COBRO, nombreMes, rangoMes, folioCobro } from "./reglas";
import { cuentaNasus, db } from "./store";

/** Suma por estado y tipo. Puro: se prueba sin base. Las notas de crédito restan; los complementos no son ingreso nuevo. */
export type FilaReporte = { tipo: string; estado: string; subtotal: number; descuento: number; iva_trasladado: number; retenciones: number; total: number };
export function totalesDelMes(filas: FilaReporte[]) {
  const suma = (l: FilaReporte[], k: "subtotal" | "descuento" | "iva_trasladado" | "retenciones" | "total") => l.reduce((n, x) => n + Math.round(Number(x[k]) * 100), 0) / 100;
  // Una cancelación en proceso sigue vigente ante el SAT hasta que se acepte.
  const vivas = filas.filter((x) => x.estado === "timbrada" || x.estado === "cancelando");
  const ing = vivas.filter((x) => x.tipo === "I"), egr = vivas.filter((x) => x.tipo === "E");
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    facturas: ing.length, notas: egr.length, base: r(suma(ing, "subtotal") - suma(ing, "descuento")), iva: suma(ing, "iva_trasladado"), retenciones: suma(ing, "retenciones"), total: suma(ing, "total"),
    baseNotas: suma(egr, "subtotal"), ivaNotas: suma(egr, "iva_trasladado"),
    baseNeta: r(suma(ing, "subtotal") - suma(ing, "descuento") - suma(egr, "subtotal")), ivaNeto: r(suma(ing, "iva_trasladado") - suma(egr, "iva_trasladado")), retencionesNetas: r(suma(ing, "retenciones") - suma(egr, "retenciones")),
  };
}
const TIPO: Record<string, string> = { I: "Ingreso", E: "Nota de crédito", P: "Complemento de pago" };
const fecha = (f: string | null) => (f ? new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", dateStyle: "short", timeStyle: "short" }).format(new Date(f)) : "");

export async function reporteMensual(mes: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const s = db(), cuenta = await cuentaNasus();
  if (!s || !cuenta) return null;
  const { desde, hasta } = rangoMes(mes);
  const [f, c] = await Promise.all([
    leerTodo<Record<string, unknown>>((a, b) => s.from("fact_comprobantes").select("id,tipo,estado,serie,folio,uuid_sat,receptor,forma_pago,metodo_pago,subtotal,descuento,iva_trasladado,retenciones,total,origen,periodo,timbrada_at,cancelada_at").eq("cuenta_id", cuenta).eq("produccion", true).not("uuid_sat", "is", null).gte("timbrada_at", desde).lt("timbrada_at", hasta).order("timbrada_at").order("id").range(a, b)),
    leerTodo<Record<string, unknown>>((a, b) => s.from("fact_cobros").select("id,origen,proveedor,proveedor_id,concepto,monto,moneda,forma_pago,pagado_at,devuelto,estado,motivo,comprobante:fact_comprobantes(uuid_sat)").eq("cuenta_id", cuenta).gte("pagado_at", desde).lt("pagado_at", hasta).order("pagado_at").order("id").range(a, b)),
  ]);
  if (f.error || c.error) return null;
  const t = totalesDelMes(f.data as unknown as FilaReporte[]);
  const cobrado = c.data.filter((x) => x.moneda === "MXN").reduce((n, x) => n + Math.round((Number(x.monto) - Number(x.devuelto)) * 100), 0) / 100;
  const sin = c.data.filter((x) => ["pendiente", "procesando", "revisar"].includes(x.estado as string));
  const p = (n: unknown): Celda => ({ pesos: Number(n) });
  return escribirXlsx([
    { nombre: "Resumen", anchos: [46, 18], filas: [
      [`Facturación de ${nombreMes(mes)}`], ["Por fecha de timbrado. Es un apoyo para tu contador: no sustituye la declaración ni los datos del SAT."], [],
      ["Facturas vigentes", t.facturas], ["Base (sin IVA)", p(t.base)], ["IVA trasladado", p(t.iva)], ["ISR retenido por clientes", p(t.retenciones)], ["Total facturado", p(t.total)], [],
      ["Notas de crédito", t.notas], ["Base de notas de crédito", p(t.baseNotas)], ["IVA de notas de crédito", p(t.ivaNotas)], [],
      ["Base neta", p(t.baseNeta)], ["IVA neto", p(t.ivaNeto)], ["ISR retenido neto", p(t.retencionesNetas)], [],
      ["Cobrado en el mes, menos devoluciones (pesos)", p(cobrado)], ["Cobros del mes sin factura", sin.length],
    ] },
    { nombre: "Comprobantes", anchos: [16, 18, 12, 12, 40, 15, 40, 8, 8, 12, 12, 12, 12, 12, 16], filas: [
      ["Fecha", "Tipo", "Estado", "Folio", "Folio fiscal", "RFC", "Cliente", "Forma", "Método", "Subtotal", "Descuento", "IVA", "Retenciones", "Total", "Cancelada"],
      ...f.data.map((x): Celda[] => { const r = (x.receptor ?? {}) as Record<string, string>; return [fecha(x.timbrada_at as string), TIPO[x.tipo as string] ?? (x.tipo as string), x.estado as string, `${x.serie ?? ""}${x.folio ?? ""}`, x.uuid_sat as string, r.Rfc ?? "", x.origen === "global" ? `Público en general (${x.periodo})` : r.Name ?? "", x.forma_pago as string, x.metodo_pago as string, p(x.subtotal), p(x.descuento), p(x.iva_trasladado), p(x.retenciones), p(x.total), fecha(x.cancelada_at as string | null)]; }),
    ] },
    { nombre: "Cobros", anchos: [16, 14, 14, 26, 50, 12, 8, 12, 14, 44, 40], filas: [
      ["Pagado", "Folio", "Proveedor", "Id del proveedor", "Concepto", "Monto", "Moneda", "Devuelto", "Estado", "Motivo", "Folio fiscal"],
      ...c.data.map((x): Celda[] => { const k = (Array.isArray(x.comprobante) ? x.comprobante[0] : x.comprobante) as { uuid_sat: string | null } | null; return [fecha(x.pagado_at as string), folioCobro(x.id as string), x.proveedor as string, x.proveedor === "manual" ? "" : (x.proveedor_id as string), x.concepto as string, p(x.monto), x.moneda as string, p(x.devuelto), x.estado as string, x.motivo ? MOTIVOS_COBRO[x.motivo as string] ?? (x.motivo as string) : "", k?.uuid_sat ?? ""]; }),
    ] },
  ]);
}
