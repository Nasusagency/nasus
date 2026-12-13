import { calcularTotales, type ConceptoEntrada, type TotalesCfdi } from "./calculo";
import { esCodigoPostal, FORMAS_PAGO, METODOS_PAGO, normalizarRfc, regimenCompatible, tipoDeRfc, USOS_CFDI } from "./validar";

/**
 * Modelo propio de una factura (CFDI 4.0 de ingreso) y su traducción al cuerpo de la API de Facturama.
 * Todo puro: se valida aquí y se prueba sin red. Los nombres del cuerpo siguen la API Web de Facturama
 * (verificar contra su sandbox al integrar; ver docs/facturacion-facturama-contabilidad.md).
 */
export type Emisor = { rfc: string; razonSocial: string; regimenFiscal: string; codigoPostal: string };
export type Receptor = { rfc: string; razonSocial: string; regimenFiscal: string; codigoPostal: string; usoCfdi: string };
export type Concepto = ConceptoEntrada & {
  claveProdServ: string; // c_ClaveProdServ (8 dígitos)
  claveUnidad: string; // c_ClaveUnidad (E48 servicio, H87 pieza…)
  unidad?: string;
  descripcion: string;
  noIdentificacion?: string;
};
export type FacturaEntrada = {
  emisor: Emisor; receptor: Receptor; conceptos: Concepto[];
  serie?: string; formaPago: string; metodoPago: "PUE" | "PPD"; moneda?: string; fecha?: Date; condicionesPago?: string;
};

export type ErrorFactura = { campo: string; codigo: string };

export function validarFactura(f: FacturaEntrada): ErrorFactura[] {
  const e: ErrorFactura[] = [];
  const bad = (campo: string, codigo: string) => e.push({ campo, codigo });
  const rE = normalizarRfc(f.emisor.rfc), rR = normalizarRfc(f.receptor.rfc);
  if (!tipoDeRfc(rE) || tipoDeRfc(rE) === "generico") bad("emisor.rfc", "rfc_invalido");
  else if (!regimenCompatible(f.emisor.regimenFiscal, rE)) bad("emisor.regimenFiscal", "regimen_no_compatible");
  if (!esCodigoPostal(f.emisor.codigoPostal)) bad("emisor.codigoPostal", "cp_invalido");
  if (!f.emisor.razonSocial.trim()) bad("emisor.razonSocial", "requerido");
  if (!tipoDeRfc(rR)) bad("receptor.rfc", "rfc_invalido");
  else if (!regimenCompatible(f.receptor.regimenFiscal, rR)) bad("receptor.regimenFiscal", "regimen_no_compatible");
  if (!esCodigoPostal(f.receptor.codigoPostal)) bad("receptor.codigoPostal", "cp_invalido");
  if (!f.receptor.razonSocial.trim()) bad("receptor.razonSocial", "requerido");
  if (!(USOS_CFDI as readonly string[]).includes(f.receptor.usoCfdi)) bad("receptor.usoCfdi", "uso_invalido");
  if (!(FORMAS_PAGO as readonly string[]).includes(f.formaPago)) bad("formaPago", "forma_pago_invalida");
  if (!(METODOS_PAGO as readonly string[]).includes(f.metodoPago)) bad("metodoPago", "metodo_pago_invalido");
  if (f.metodoPago === "PPD" && f.formaPago !== "99") bad("formaPago", "ppd_requiere_99");
  if (f.metodoPago === "PUE" && f.formaPago === "99") bad("formaPago", "pue_no_admite_99");
  if (!f.conceptos.length) bad("conceptos", "sin_conceptos");
  f.conceptos.forEach((c, i) => {
    if (!/^\d{8}$/.test(c.claveProdServ)) bad(`conceptos.${i}.claveProdServ`, "clave_invalida");
    if (!/^[A-Z0-9]{2,3}$/.test(c.claveUnidad)) bad(`conceptos.${i}.claveUnidad`, "unidad_invalida");
    if (!c.descripcion.trim()) bad(`conceptos.${i}.descripcion`, "requerido");
    if (c.objetoImp === "02" && !(c.traslados?.length || c.retenciones?.length)) bad(`conceptos.${i}.impuestos`, "objeto_sin_impuestos");
  });
  return e;
}

const t6 = (n: number) => Number(n.toFixed(6));

/** Cuerpo para `POST /3/cfdis` de Facturama. Lanza si la factura no es válida (nunca timbra a medias). */
export function aCuerpoFacturama(f: FacturaEntrada): { cuerpo: Record<string, unknown>; totales: TotalesCfdi } {
  const errores = validarFactura(f);
  if (errores.length) throw new Error(`factura_invalida:${errores[0].codigo}`);
  const totales = calcularTotales(f.conceptos);
  const items = f.conceptos.map((c, i) => {
    const k = totales.conceptos[i];
    const base: Record<string, unknown> = {
      ProductCode: c.claveProdServ, UnitCode: c.claveUnidad, Unit: c.unidad ?? undefined,
      Description: c.descripcion.trim(), IdentificationNumber: c.noIdentificacion,
      Quantity: t6(c.cantidad), UnitPrice: t6(c.precioUnitario), Subtotal: k.importe, Discount: k.descuento || undefined,
      TaxObject: c.objetoImp,
    };
    if (c.objetoImp === "02" || c.objetoImp === "03") {
      base.Taxes = k.impuestos.map((x) => ({ Name: x.impuesto, Rate: x.tasa, Base: x.base, Total: x.importe, IsRetention: x.esRetencion }));
    }
    base.Total = k.total;
    return base;
  });
  const cuerpo: Record<string, unknown> = {
    CfdiType: "I", Currency: f.moneda ?? "MXN", ExpeditionPlace: f.emisor.codigoPostal,
    PaymentForm: f.formaPago, PaymentMethod: f.metodoPago, Serie: f.serie, PaymentConditions: f.condicionesPago,
    Date: f.fecha ? f.fecha.toISOString().slice(0, 19) : undefined,
    Issuer: { Rfc: normalizarRfc(f.emisor.rfc), Name: f.emisor.razonSocial.trim(), FiscalRegime: f.emisor.regimenFiscal },
    Receiver: { Rfc: normalizarRfc(f.receptor.rfc), Name: f.receptor.razonSocial.trim(), CfdiUse: f.receptor.usoCfdi, FiscalRegime: f.receptor.regimenFiscal, TaxZipCode: f.receptor.codigoPostal },
    Items: items,
  };
  return { cuerpo: JSON.parse(JSON.stringify(cuerpo)), totales }; // quita los undefined
}
