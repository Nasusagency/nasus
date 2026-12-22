import { calcularTotales, type ConceptoEntrada, type TotalesCfdi } from "./calculo";
import { esCodigoPostal, FORMAS_PAGO, METODOS_PAGO, normalizarRfc, regimenCompatible, RFC_GENERICO_EXTRANJERO, tipoDeRfc, usoCompatible, USOS_CFDI } from "./validar";

/**
 * Modelo propio de una factura (CFDI 4.0 de ingreso) y su traducción al cuerpo de la API de Facturama.
 * Todo puro: se valida aquí y se prueba sin red. Los nombres del cuerpo siguen la API Web de Facturama
 * (comparados con su colección oficial de Postman y sus SDK; falta timbrar uno de prueba en su sandbox).
 */
export type Emisor = { rfc: string; razonSocial: string; regimenFiscal: string; codigoPostal: string };
export type Receptor = { rfc: string; razonSocial: string; regimenFiscal: string; codigoPostal: string; usoCfdi: string; /** País (ISO de 3 letras) si es extranjero. */ residenciaFiscal?: string };
export type Concepto = ConceptoEntrada & {
  claveProdServ: string; // c_ClaveProdServ (8 dígitos)
  claveUnidad: string; // c_ClaveUnidad (E48 servicio, H87 pieza…)
  unidad?: string;
  descripcion: string;
  noIdentificacion?: string;
};
export type FacturaEntrada = {
  /** I = ingreso (por omisión), E = nota de crédito. */
  tipo?: "I" | "E";
  /** Comprobantes relacionados (01 nota de crédito, 04 sustitución…). */
  relacion?: { tipo: string; uuids: string[] };
  /** Referencia propia para encontrar el comprobante en Facturama. */
  orden?: string;
  emisor: Emisor; receptor: Receptor; conceptos: Concepto[];
  serie?: string; formaPago: string; metodoPago: "PUE" | "PPD"; moneda?: string; fecha?: Date; condicionesPago?: string;
  /** Solo para «PUBLICO EN GENERAL» (factura global). Si falta, se usa mensual con el mes y año de la fecha (hora de México). */
  informacionGlobal?: { periodicidad: string; meses: string; anio: number };
};

export const RFC_PUBLICO_GENERAL = "XAXX010101000";
/** CFDI 4.0: con RFC genérico nacional y nombre «PUBLICO EN GENERAL» el SAT exige el nodo InformacionGlobal. */
export const esPublicoEnGeneral = (r: Pick<Receptor, "rfc" | "razonSocial">): boolean =>
  normalizarRfc(r.rfc) === RFC_PUBLICO_GENERAL && r.razonSocial.trim().toUpperCase() === "PUBLICO EN GENERAL";

/** Mes (01–12) y año de una fecha en hora de México. */
export function mesAnioMexico(fecha: Date): { meses: string; anio: number } {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit" }).formatToParts(fecha);
  return { meses: p.find((x) => x.type === "month")!.value, anio: Number(p.find((x) => x.type === "year")!.value) };
}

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
  else if (tipoDeRfc(rR) && !usoCompatible(f.receptor.usoCfdi, f.receptor.regimenFiscal, rR)) bad("receptor.usoCfdi", "uso_no_compatible");
  if (rR === RFC_GENERICO_EXTRANJERO) {
    if (f.receptor.regimenFiscal !== "616") bad("receptor.regimenFiscal", "extranjero_requiere_616");
    if (f.receptor.usoCfdi !== "S01") bad("receptor.usoCfdi", "extranjero_requiere_s01");
    if (f.receptor.codigoPostal !== f.emisor.codigoPostal) bad("receptor.codigoPostal", "extranjero_cp_del_emisor");
    if (f.receptor.residenciaFiscal && !/^[A-Z]{3}$/.test(f.receptor.residenciaFiscal)) bad("receptor.residenciaFiscal", "pais_invalido");
  }
  if (esPublicoEnGeneral(f.receptor)) {
    if (f.receptor.regimenFiscal !== "616") bad("receptor.regimenFiscal", "publico_requiere_616");
    if (f.receptor.usoCfdi !== "S01") bad("receptor.usoCfdi", "publico_requiere_s01");
    if (f.receptor.codigoPostal !== f.emisor.codigoPostal) bad("receptor.codigoPostal", "publico_cp_del_emisor");
    const g = f.informacionGlobal;
    if (g && (!/^0[1-5]$/.test(g.periodicidad) || !/^(0[1-9]|1[0-8])$/.test(g.meses) || !Number.isInteger(g.anio) || g.anio < 2022)) bad("informacionGlobal", "informacion_global_invalida");
  }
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
    NameId: f.tipo === "E" ? "2" : "1", // título del PDF: 1 Factura, 2 Nota de crédito
    CfdiType: f.tipo ?? "I", Exportation: "01", OrderNumber: f.orden, Currency: f.moneda ?? "MXN", ExpeditionPlace: f.emisor.codigoPostal,
    PaymentForm: f.formaPago, PaymentMethod: f.metodoPago, Serie: f.serie, PaymentConditions: f.condicionesPago,
    Date: f.fecha ? f.fecha.toISOString().slice(0, 19) : undefined,
    Issuer: { Rfc: normalizarRfc(f.emisor.rfc), Name: f.emisor.razonSocial.trim(), FiscalRegime: f.emisor.regimenFiscal },
    Receiver: { Rfc: normalizarRfc(f.receptor.rfc), Name: f.receptor.razonSocial.trim(), CfdiUse: f.receptor.usoCfdi, FiscalRegime: f.receptor.regimenFiscal, TaxZipCode: f.receptor.codigoPostal, TaxResidence: f.receptor.residenciaFiscal },
    Relations: f.relacion ? { Type: f.relacion.tipo, Cfdis: f.relacion.uuids.map((u) => ({ Uuid: u })) } : undefined,
    Items: items,
  };
  if (esPublicoEnGeneral(f.receptor)) {
    const g = f.informacionGlobal ?? { periodicidad: "04", ...mesAnioMexico(f.fecha ?? new Date()) };
    cuerpo.GlobalInformation = { Periodicity: g.periodicidad, Months: g.meses, Year: g.anio };
  }
  return { cuerpo: JSON.parse(JSON.stringify(cuerpo)), totales }; // quita los undefined
}
