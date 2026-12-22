import type { ClienteFila, EmisorFila } from "./armar";
import { aplicaRetencionResico, RETENCION_ISR_RESICO } from "./armar";
import { aCentavos, aPesos, type Retencion, type Traslado } from "./calculo";
import { mesAnioMexico, RFC_PUBLICO_GENERAL, type FacturaEntrada } from "./cfdi";
import { normalizarRfc, RFC_GENERICO_EXTRANJERO } from "./validar";

/**
 * Reglas de la facturación automática de Nasus. Todo puro (sin red ni base), se prueba en tests/facturacion-auto.test.ts.
 * Principio: el código solo decide lo que tiene una única respuesta; lo que depende de un criterio fiscal (retención,
 * extranjeros, otra moneda, devoluciones parciales, meses cerrados) queda en «revisar» para una persona.
 */
export type EstadoCobro = "pendiente" | "procesando" | "facturado" | "en_global" | "revisar" | "excluido";
export type Cobro = {
  id: string; origen: "membresia" | "pago" | "manual"; concepto: string; monto: number; moneda: string; forma_pago: string;
  pagado_at: string; devuelto: number; acreditado: number; estado: EstadoCobro; motivo: string | null;
  comprobante_id: string | null; cliente_id: string | null; espacio_id: string | null; contact_id: string | null;
};
export type Ajustes = { auto: boolean; clave_membresia: string | null; clave_servicios: string | null; clave_unidad: string; iva_tasa: number; retencion: "revisar" | "sin" };

const HORA = 3_600_000;
/** El SAT acepta timbrar hasta 72 h después de la fecha del comprobante: un pago del día 31 se puede facturar el 1. */
export const MARGEN_CIERRE_MS = 72 * HORA;

/** «2026-12» en hora de México. */
export const mesDe = (f: Date | string): string => { const m = mesAnioMexico(new Date(f)); return `${m.anio}-${m.meses}`; };
export const mesAnterior = (mes: string): string => { const [a, m] = mes.split("-").map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`; };
export const esMes = (v: unknown): v is string => typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const nombreMes = (mes: string): string => `${MESES[Number(mes.slice(5)) - 1]} ${mes.slice(0, 4)}`;
/** Primer instante del mes en la Ciudad de México (UTC−6 todo el año desde 2022) y del siguiente. */
export function rangoMes(mes: string): { desde: string; hasta: string } {
  const [a, m] = mes.split("-").map(Number);
  return { desde: new Date(Date.UTC(a, m - 1, 1, 6)).toISOString(), hasta: new Date(Date.UTC(a, m, 1, 6)).toISOString() };
}
/** Faltan 3 días o menos para que cierre el mes (hora de México). */
export const cercaDelCierre = (ahora: Date): boolean => mesDe(ahora) !== mesDe(new Date(ahora.getTime() + 3 * 24 * HORA));

/** c_FormaPago según cómo pagó. Lo que no es claro va como 31 (intermediario de pagos). */
export function formaPagoSat(proveedor: string, tipo: string | null | undefined): string {
  const t = (tipo ?? "").toLowerCase();
  if (proveedor === "paypal") return "31";
  if (t === "credit_card" || t === "credit") return "04";
  if (t === "debit_card" || t === "debit") return "28";
  if (t === "bank_transfer") return "03";
  if (t === "ticket" || t === "atm") return "01";
  return "31";
}

export type Decision = { accion: "facturar" } | { accion: "esperar" } | { accion: "excluir"; motivo: string } | { accion: "revisar"; motivo: string };

/** Qué hacer con un cobro PENDIENTE. `cliente` = sus datos fiscales, si los dio. */
export function decidirCobro(c: Cobro, cliente: ClienteFila | null, emisor: EmisorFila, aj: Ajustes, ahora: Date): Decision {
  if (c.devuelto >= c.monto) return { accion: "excluir", motivo: "devuelto" };
  if (c.moneda !== "MXN") return { accion: "revisar", motivo: "otra_moneda" };
  if (c.devuelto > 0 && c.motivo !== "confirmado") return { accion: "revisar", motivo: "devolucion_parcial" };
  const otroMes = mesDe(c.pagado_at) !== mesDe(ahora);
  if (!cliente) return { accion: "esperar" }; // entra a la global al cerrar el mes
  if (otroMes && ahora.getTime() - Date.parse(c.pagado_at) > MARGEN_CIERRE_MS) return { accion: "revisar", motivo: "mes_cerrado" };
  if (normalizarRfc(cliente.rfc) === RFC_GENERICO_EXTRANJERO) return { accion: "revisar", motivo: "extranjero" };
  if (!claveDe(c, aj)) return { accion: "revisar", motivo: "falta_clave" };
  if (aj.retencion === "revisar" && aplicaRetencionResico(emisor, cliente)) return { accion: "revisar", motivo: "retencion" };
  return { accion: "facturar" };
}
export const claveDe = (c: Pick<Cobro, "origen">, aj: Ajustes): string | null => (c.origen === "membresia" ? aj.clave_membresia : aj.clave_servicios ?? aj.clave_membresia);

export type FacturaAMano = { total: number; retenciones: number; rfc: string | null };
/**
 * ¿Parece el pago de una factura que ya se hizo a mano? Mismo importe (contando lo retenido); en membresías, cuyos precios
 * se repiten, además el mismo RFC. Una persona lo confirma: facturarlo otra vez sería declarar doble el ingreso.
 */
export function yaFacturadoAMano(c: Pick<Cobro, "origen" | "monto" | "motivo">, cliente: Pick<ClienteFila, "rfc"> | null, hechas: FacturaAMano[]): boolean {
  if (c.motivo === "confirmado") return false;
  return hechas.some((f) => Math.abs(aCentavos(f.total) + aCentavos(f.retenciones) - aCentavos(c.monto)) <= 1 && (c.origen !== "membresia" || (!!cliente && f.rfc === normalizarRfc(cliente.rfc))));
}

/** ¿Este cobro entra a la factura global de `mes`? Solo lo que sigue sin factura, sin datos y en pesos. */
export function entraEnGlobal(c: Cobro, mes: string): boolean {
  if (mesDe(c.pagado_at) !== mes || c.moneda !== "MXN" || c.devuelto >= c.monto || (c.devuelto > 0 && c.motivo !== "confirmado" && c.motivo !== "global_cancelada")) return false;
  return c.estado === "pendiente" || (c.estado === "revisar" && c.motivo === "global_cancelada");
}

/** Base (sin impuestos) cuyo total da `total`, por centavos; si no hay exacta, la más cercana (difiere 1 centavo). */
export function baseDeTotal(total: number, traslado: number, retencion = 0): number {
  const objetivo = aCentavos(total);
  const de = (b: number) => b + aCentavos((b / 100) * traslado) - aCentavos((b / 100) * retencion);
  const cerca = Math.round(objetivo / (1 + traslado - retencion));
  let mejor = cerca;
  for (const b of [cerca, cerca - 1, cerca + 1]) if (b > 0 && Math.abs(de(b) - objetivo) < Math.abs(de(mejor) - objetivo)) mejor = b;
  return aPesos(mejor);
}

/** Folio corto y estable del cobro (va como número de identificación y en la global). */
export const folioCobro = (id: string): string => `C-${id.replace(/-/g, "").slice(0, 10).toUpperCase()}`;
/** Número de orden con el que se busca el comprobante en Facturama si se cortó la respuesta. */
export const ordenDe = (id: string): string => `NAS-${id.replace(/-/g, "").slice(0, 16).toUpperCase()}`;

/** Lo que de verdad quedó cobrado. */
const neto = (c: Pick<Cobro, "monto" | "devuelto">) => aPesos(aCentavos(c.monto) - aCentavos(c.devuelto));
const emisorDe = (e: EmisorFila) => ({ rfc: e.rfc, razonSocial: e.razon_social, regimenFiscal: e.regimen_fiscal, codigoPostal: e.codigo_postal });
export const receptorDe = (c: ClienteFila) => ({ rfc: c.rfc, razonSocial: c.razon_social, regimenFiscal: c.regimen_fiscal, codigoPostal: c.codigo_postal, usoCfdi: c.uso_cfdi, residenciaFiscal: c.residencia_fiscal ?? undefined });

/**
 * Factura de un cobro. El precio ya se cobró con IVA incluido: la base sale de ahí y el total es lo cobrado. Con
 * `retener` el total baja 1.25 % (la persona moral lo retiene): solo cuando alguien lo decide en el panel.
 */
export function facturaDeCobro(c: Cobro, cliente: ClienteFila, emisor: EmisorFila, aj: Ajustes, retener: boolean): FacturaEntrada {
  const clave = claveDe(c, aj);
  if (!clave) throw new Error("falta_clave");
  if (c.moneda !== "MXN") throw new Error("otra_moneda");
  if (!(neto(c) > 0)) throw new Error("devuelto");
  return {
    emisor: emisorDe(emisor), receptor: receptorDe(cliente), serie: emisor.serie ?? undefined, formaPago: c.forma_pago, metodoPago: "PUE",
    conceptos: [{
      claveProdServ: clave, claveUnidad: aj.clave_unidad, unidad: aj.clave_unidad === "E48" ? "Unidad de servicio" : undefined, descripcion: c.concepto,
      noIdentificacion: folioCobro(c.id), cantidad: 1, precioUnitario: baseDeTotal(neto(c), aj.iva_tasa), objetoImp: "02",
      traslados: [{ impuesto: "IVA", tasa: aj.iva_tasa }],
      retenciones: retener && aplicaRetencionResico(emisor, cliente) ? [{ impuesto: "ISR", tasa: RETENCION_ISR_RESICO }] : [],
    }],
  };
}

/** Factura global del mes a «PUBLICO EN GENERAL»: un concepto «Venta» por cobro; forma de pago = la de mayor monto. */
export function facturaGlobal(cobros: Cobro[], mes: string, emisor: EmisorFila, aj: Ajustes): FacturaEntrada {
  if (!cobros.length) throw new Error("sin_conceptos");
  const porForma = new Map<string, number>();
  for (const c of cobros) porForma.set(c.forma_pago, (porForma.get(c.forma_pago) ?? 0) + aCentavos(neto(c)));
  const formaPago = [...porForma].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  return {
    emisor: emisorDe(emisor), serie: emisor.serie ?? undefined, formaPago, metodoPago: "PUE",
    receptor: { rfc: RFC_PUBLICO_GENERAL, razonSocial: "PUBLICO EN GENERAL", regimenFiscal: "616", codigoPostal: emisor.codigo_postal, usoCfdi: "S01" },
    informacionGlobal: { periodicidad: "04", meses: mes.slice(5), anio: Number(mes.slice(0, 4)) },
    conceptos: cobros.map((c) => ({
      claveProdServ: "01010101", claveUnidad: "ACT", unidad: "Actividad", descripcion: "Venta", noIdentificacion: folioCobro(c.id),
      cantidad: 1, precioUnitario: baseDeTotal(neto(c), aj.iva_tasa), objetoImp: "02" as const, traslados: [{ impuesto: "IVA" as const, tasa: aj.iva_tasa }],
    })),
  };
}

/** Concepto ya timbrado, tal como se guardó en `fact_comprobantes.conceptos` (formato de Facturama). */
export type ItemGuardado = { TaxObject?: string; Subtotal?: number; Discount?: number; Total?: number; Taxes?: Array<{ Name: string; Rate: number; Base: number; Total: number; IsRetention: boolean }> };
/** Impuestos de un comprobante ya timbrado, agrupados por tasa. */
export function impuestosDeItems(items: ItemGuardado[]): Array<{ impuesto: string; tasa: number; base: number; esRetencion: boolean }> {
  const m = new Map<string, { impuesto: string; tasa: number; base: number; esRetencion: boolean }>();
  for (const i of items) for (const t of i.Taxes ?? []) {
    const k = `${t.Name}|${t.Rate}|${t.IsRetention}`, p = m.get(k);
    if (p) p.base = aPesos(aCentavos(p.base) + aCentavos(t.Base)); else m.set(k, { impuesto: t.Name, tasa: Number(t.Rate), base: Number(t.Base), esRetencion: Boolean(t.IsRetention) });
  }
  return [...m.values()];
}

/** Uso del CFDI de una nota de crédito: G02, salvo regímenes que no lo admiten. */
export const usoDeNota = (regimen: string): string => (regimen === "616" || regimen === "605" ? "S01" : "G02");

/** Nota de crédito (CFDI de egreso, relación 01) por `monto` con impuestos incluidos, a las tasas de la factura original. */
export function notaDeCredito(args: { original: { uuid: string; total: number; items: ItemGuardado[] }; cliente: ClienteFila; emisor: EmisorFila; monto: number; formaPago: string }): FacturaEntrada {
  const { original, cliente, emisor } = args;
  if (!(args.monto > 0) || aCentavos(args.monto) > aCentavos(original.total)) throw new Error("monto_invalido");
  const imp = impuestosDeItems(original.items);
  const tras = imp.filter((x) => !x.esRetencion), rets = imp.filter((x) => x.esRetencion);
  if (tras.length !== 1 || tras[0].impuesto !== "IVA" || rets.length > 1) throw new Error("impuestos_mixtos");
  const traslados: Traslado[] = [{ impuesto: "IVA", tasa: tras[0].tasa }];
  const retenciones: Retencion[] = rets.map((r) => ({ impuesto: r.impuesto as Retencion["impuesto"], tasa: r.tasa }));
  return {
    tipo: "E", relacion: { tipo: "01", uuids: [original.uuid] }, emisor: emisorDe(emisor), serie: emisor.serie ?? undefined, formaPago: args.formaPago, metodoPago: "PUE",
    receptor: { ...receptorDe(cliente), usoCfdi: usoDeNota(cliente.regimen_fiscal) },
    conceptos: [{ claveProdServ: "84111506", claveUnidad: "ACT", unidad: "Actividad", descripcion: "Devolución", cantidad: 1, precioUnitario: baseDeTotal(args.monto, tras[0].tasa, rets[0]?.tasa ?? 0), objetoImp: "02", traslados, retenciones }],
  };
}

export type PagoParcial = { fecha: string; monto: number; formaPago: string; parcialidad: number; saldoAnterior: number };
/** Complemento de pago (CFDI tipo P) de una factura PPD. Los impuestos van en proporción a lo pagado. */
export function complementoDePago(args: { original: { uuid: string; serie: string | null; folio: string | null; total: number; items: ItemGuardado[] }; cliente: ClienteFila; emisor: EmisorFila; pago: PagoParcial }): Record<string, unknown> {
  const { original: o, cliente, emisor, pago } = args;
  const pagado = aCentavos(pago.monto), saldo = aCentavos(pago.saldoAnterior);
  if (!(pagado > 0)) throw new Error("monto_invalido");
  if (pagado > saldo) throw new Error("pago_mayor_al_saldo");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pago.fecha)) throw new Error("fecha_invalida");
  if (pago.formaPago === "99") throw new Error("factura_invalida:pue_no_admite_99");
  const parte = pagado / aCentavos(o.total);
  const Taxes = impuestosDeItems(o.items).map((t) => {
    const base = aPesos(aCentavos(t.base * parte));
    return { Name: t.impuesto, Rate: t.tasa, Base: base, Total: aPesos(aCentavos(base * t.tasa)), IsRetention: t.esRetencion };
  });
  const doc: Record<string, unknown> = {
    TaxObject: Taxes.length ? "02" : "01", Uuid: o.uuid, Serie: o.serie ?? undefined, Folio: o.folio ?? undefined, Currency: "MXN", PaymentMethod: "PPD",
    PartialityNumber: pago.parcialidad, PreviousBalanceAmount: aPesos(saldo), AmountPaid: aPesos(pagado), ImpSaldoInsoluto: aPesos(saldo - pagado), Taxes: Taxes.length ? Taxes : undefined,
  };
  return JSON.parse(JSON.stringify({
    NameId: "14", CfdiType: "P", ExpeditionPlace: emisor.codigo_postal, Exportation: "01", Serie: emisor.serie ?? undefined,
    Receiver: { Rfc: normalizarRfc(cliente.rfc), Name: cliente.razon_social, CfdiUse: "CP01", FiscalRegime: cliente.regimen_fiscal, TaxZipCode: cliente.codigo_postal },
    Complemento: { Payments: [{ Date: pago.fecha, PaymentForm: pago.formaPago, Amount: aPesos(pagado), Currency: "MXN", RelatedDocuments: [doc] }] },
  }));
}

export type EstadoCancelacion = "cancelada" | "en_proceso" | "rechazada";
/**
 * Respuesta de Facturama al cancelar (SDK oficial: canceled | requested | rejected). Solo un «cancelada» exacto cuenta
 * como cancelada: cualquier otra cosa, incluida una respuesta vacía, queda en proceso.
 */
export function leerCancelacion(status: string | null | undefined): EstadoCancelacion {
  const s = (status ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (["canceled", "cancelled", "cancelado", "cancelada", "cancel"].includes(s)) return "cancelada";
  if (/reject|rechaz/.test(s)) return "rechazada";
  return "en_proceso";
}

/** Un comprobante encontrado en Facturama por número de orden. */
export type Encontrado = { Id?: string; Uuid?: string; Serie?: string | null; Folio?: string | null; Date?: string; Total?: number; OrderNumber?: string | null; Status?: string | null; IsActive?: boolean };
/**
 * Tras un corte: ¿se timbró? Solo se afirma que NO cuando Facturama devuelve una lista vacía; si devuelve otras
 * facturas (como si ignorara el filtro) no se sabe y lo revisa una persona. Así nunca se timbra dos veces.
 */
export function buscarTimbrada(lista: unknown, orden: string): { estado: "timbrada"; cfdi: Encontrado & { Id: string; Uuid: string } } | { estado: "no_existe" } | { estado: "no_se_sabe" } {
  if (!Array.isArray(lista)) return { estado: "no_se_sabe" };
  if (!lista.length) return { estado: "no_existe" };
  const f = (lista as Encontrado[]).find((x) => x && x.OrderNumber === orden);
  return f && f.Id && f.Uuid ? { estado: "timbrada", cfdi: f as Encontrado & { Id: string; Uuid: string } } : { estado: "no_se_sabe" };
}

export const MOTIVOS_COBRO: Record<string, string> = {
  devuelto: "Se devolvió completo: no se factura.", otra_moneda: "Se cobró en otra moneda: confirma con tu contador el tipo de cambio.",
  devolucion_parcial: "Hubo una devolución parcial antes de facturar. Si el monto devuelto es correcto, confírmalo y se factura lo que quedó cobrado.",
  devolucion_sin_monto: "PayPal avisa de una devolución parcial sin decir cuánto: anota el monto.",
  mes_cerrado: "Es de un mes ya cerrado. Si no entró en la factura global, todavía lo puedes facturar.",
  extranjero: "Cliente extranjero: confirma con tu contador el IVA antes de facturar.", falta_clave: "Falta la clave del SAT en los ajustes.",
  retencion: "Persona moral que paga a RESICO: decide si la factura lleva retención de ISR (1.25 %).",
  factura_cancelada: "Su factura se canceló. Vuelve a facturarlo si hace falta.", global_cancelada: "La global de ese mes se canceló. Factúralo aparte o vuelve a emitir la global.",
  posible_ya_facturado: "Hay una factura hecha a mano por este mismo importe. Si es esta venta, márcala como ya facturada (si era PPD, registra el pago en esa factura).",
  confirmado: "Lo confirmaste a mano.",
  no_se_timbro: "Se cortó la conexión y Facturama confirma que no se timbró. Puedes repetirlo.", quitado_a_mano: "Lo quitaste tú de la facturación.",
};
