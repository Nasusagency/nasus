/**
 * Caja, fase 3c: factura (CFDI 4.0) de una venta de la caja, timbrada con la cuenta de Facturama DEL NEGOCIO.
 * Puro: sin red ni base, se prueba sin nada. Reutiliza el cálculo y la validación de `lib/facturacion`.
 * - Los precios de la caja llevan IVA incluido: el precio unitario del CFDI es el importe sin IVA / cantidad.
 * - Clave genérica del SAT 01010101 («No existe en el catálogo»); la unidad sale de la que usa el negocio.
 * - Solo ventas pagadas completas (PUE); lo fiado o con abono se factura después (complemento de pago: fase siguiente).
 */
import { aplicaRetencionResico, limpiarCliente, RETENCION_ISR_RESICO } from "@/lib/facturacion/armar";
import { aCentavos, aPesos } from "@/lib/facturacion/calculo";
import { aCuerpoFacturama, type Concepto, type FacturaEntrada } from "@/lib/facturacion/cfdi";
import { normalizarRfc, tipoDeRfc } from "@/lib/facturacion/validar";
import type { FormaPago } from "./core";

export const CLAVE_GENERICA = "01010101";
export const TASAS_IVA = [0.16, 0.08, 0] as const;
export type TasaIva = (typeof TASAS_IVA)[number];

/** Datos fiscales del negocio (salen del perfil de su cuenta de Facturama). */
export interface EmisorNegocio { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; serie: string | null; iva: TasaIva }
export interface LineaFacturable { descripcion: string; unidad: string; cantidad: number; monto: number | null }
export interface ReceptorFactura { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; uso_cfdi: string; correo: string | null }
export type Tarjeta = "credito" | "debito";

/** c_ClaveUnidad a partir de la unidad que escribe el negocio. Lo desconocido va como pieza (H87). */
export function claveUnidad(unidad: string): { clave: string; nombre: string } {
  const u = unidad.trim().toLowerCase().replace(/\.$/, "");
  if (/^(kg|kgs|kilo|kilos|kilogramos?)$/.test(u)) return { clave: "KGM", nombre: "Kilogramo" };
  if (/^(g|gr|grs|gramos?)$/.test(u)) return { clave: "GRM", nombre: "Gramo" };
  if (/^(l|lt|lts|litros?)$/.test(u)) return { clave: "LTR", nombre: "Litro" };
  if (/^(ml|mililitros?)$/.test(u)) return { clave: "MLT", nombre: "Mililitro" };
  if (/^(m|mt|mts|metros?)$/.test(u)) return { clave: "MTR", nombre: "Metro" };
  if (/^(servicios?|serv)$/.test(u)) return { clave: "E48", nombre: "Unidad de servicio" };
  if (/^(caja|cajas)$/.test(u)) return { clave: "XBX", nombre: "Caja" };
  if (/^(paquetes?|paq)$/.test(u)) return { clave: "XPK", nombre: "Paquete" };
  return { clave: "H87", nombre: "Pieza" };
}

/** c_FormaPago del SAT para lo que se cobró en la caja. */
export function formaSat(f: FormaPago, tarjeta: Tarjeta = "debito"): string {
  if (f === "efectivo") return "01";
  if (f === "transferencia") return "03";
  if (f === "mercadopago") return "31"; // intermediario de pagos
  return tarjeta === "credito" ? "04" : "28";
}

/** El receptor que escribe la persona en la caja (mismas reglas que la facturación de Nasus). */
export function validarReceptor(raw: unknown): { ok: true; receptor: ReceptorFactura } | { ok: false; codigo: string } {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof b.rfc === "string" && tipoDeRfc(b.rfc) === "generico") return { ok: false, codigo: "rfc_generico" };
  const r = limpiarCliente(b);
  if (!r.ok) return { ok: false, codigo: r.codigo };
  return { ok: true, receptor: r.v };
}

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Arma la factura de una venta. `lineas` = las líneas de la venta (monto = lo cobrado CON IVA, ya con el
 * descuento repartido). Lanza `factura_invalida:<código>` o un código propio si algo no cuadra.
 */
export function armarFacturaVenta(args: { emisor: EmisorNegocio; receptor: ReceptorFactura; lineas: LineaFacturable[]; formaPago: FormaPago; tarjeta?: Tarjeta; fecha?: Date }): { entrada: FacturaEntrada; cuerpo: Record<string, unknown>; total: number; totalVenta: number; retencion: boolean } {
  const { emisor, receptor } = args;
  if (!args.lineas.length) throw new Error("sin_conceptos");
  if (args.lineas.some((l) => l.monto == null || !(l.monto > 0))) throw new Error("venta_sin_precio");
  const retencion = aplicaRetencionResico(emisor, receptor);
  const conceptos: Concepto[] = args.lineas.map((l) => {
    if (!(Number.isFinite(l.cantidad) && l.cantidad > 0)) throw new Error("cantidad_invalida");
    const u = claveUnidad(l.unidad);
    const sinIva = aPesos(aCentavos((l.monto as number) / (1 + emisor.iva)));
    return {
      claveProdServ: CLAVE_GENERICA, claveUnidad: u.clave, unidad: u.nombre, descripcion: l.descripcion.trim().slice(0, 1000) || "Producto",
      cantidad: r6(l.cantidad), precioUnitario: r6(sinIva / l.cantidad), objetoImp: "02",
      traslados: [{ impuesto: "IVA", tasa: emisor.iva }],
      retenciones: retencion ? [{ impuesto: "ISR", tasa: RETENCION_ISR_RESICO }] : [],
    };
  });
  const entrada: FacturaEntrada = {
    emisor: { rfc: emisor.rfc, razonSocial: emisor.razon_social, regimenFiscal: emisor.regimen_fiscal, codigoPostal: emisor.codigo_postal },
    receptor: { rfc: receptor.rfc, razonSocial: receptor.razon_social, regimenFiscal: receptor.regimen_fiscal, codigoPostal: receptor.codigo_postal, usoCfdi: receptor.uso_cfdi },
    conceptos, serie: emisor.serie ?? undefined, formaPago: formaSat(args.formaPago, args.tarjeta), metodoPago: "PUE", fecha: args.fecha,
  };
  const { cuerpo, totales } = aCuerpoFacturama(entrada);
  const totalVenta = aPesos(args.lineas.reduce((s, l) => s + aCentavos(l.monto as number), 0));
  return { entrada, cuerpo, total: totales.total, totalVenta, retencion };
}

/** Mes y año en hora de México (una venta se factura en el mes en que se hizo). */
export function mesMexico(fecha: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit" }).format(fecha);
}

/**
 * ¿Se puede facturar esta venta? Movimientos de caja de la venta (sin anular). Debe estar pagada completa
 * (todas las líneas con forma de pago) con una sola forma de pago y ser del mes en curso.
 */
export function revisarVenta(movs: Array<{ forma_pago?: FormaPago | null; created_at: string; monto: number | null }>, ahora = new Date()): { ok: true; formaPago: FormaPago } | { ok: false; codigo: string } {
  if (!movs.length) return { ok: false, codigo: "venta_no_encontrada" };
  const formas = new Set(movs.map((m) => m.forma_pago ?? null));
  if (formas.has(null)) return { ok: false, codigo: "venta_no_pagada" };
  if (formas.size > 1) return { ok: false, codigo: "venta_formas_mixtas" };
  if (movs.some((m) => mesMexico(new Date(m.created_at)) !== mesMexico(ahora))) return { ok: false, codigo: "fuera_de_mes" };
  if (movs.some((m) => m.monto == null || !(m.monto > 0))) return { ok: false, codigo: "venta_sin_precio" };
  return { ok: true, formaPago: [...formas][0] as FormaPago };
}

/** Lo que el negocio escribe en «Tus cuentas» además de las credenciales. */
export function limpiarAjustes(raw: unknown): { ok: true; serie: string | null; iva: TasaIva } | { ok: false; codigo: string } {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const serie = typeof o.serie === "string" ? o.serie.trim().toUpperCase() : "";
  if (serie && !/^[A-Z0-9]{1,10}$/.test(serie)) return { ok: false, codigo: "serie_invalida" };
  const iva = o.iva === undefined || o.iva === "" ? 0.16 : Number(o.iva);
  if (!(TASAS_IVA as readonly number[]).includes(iva)) return { ok: false, codigo: "tasa_invalida" };
  return { ok: true, serie: serie || null, iva: iva as TasaIva };
}

/** Perfil fiscal que devuelve Facturama (`GET /TaxEntity`), leído a la defensiva. */
export function perfilDeFacturama(j: unknown): Omit<EmisorNegocio, "serie" | "iva"> | null {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const dir = (o.TaxAddress && typeof o.TaxAddress === "object" ? o.TaxAddress : {}) as Record<string, unknown>;
  const rfc = normalizarRfc(String(o.Rfc ?? ""));
  const razon = String(o.TaxName ?? o.Name ?? "").trim().toUpperCase().slice(0, 250);
  const regimen = String(o.FiscalRegime ?? "").match(/\d{3}/)?.[0] ?? "";
  const cp = String(dir.ZipCode ?? o.ZipCode ?? "").trim();
  const t = tipoDeRfc(rfc);
  if (!t || t === "generico" || !razon || !regimen || !/^\d{5}$/.test(cp)) return null;
  return { rfc, razon_social: razon, regimen_fiscal: regimen, codigo_postal: cp };
}

export const limpiarUsuarioFacturama = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[A-Za-z0-9_.@-]{3,100}$/.test(s) ? s : null;
};
export const limpiarClaveFacturama = (v: unknown): string | null => {
  const s = typeof v === "string" ? v : "";
  return s.length >= 4 && s.length <= 200 && !/[\u0000-\u001f]/.test(s) ? s : null;
};

export const MENSAJES_FACTURA: Record<string, string> = {
  rfc_invalido: "El RFC no es válido.", rfc_generico: "Para «público en general» no hace falta factura individual: entra en tu factura global.",
  regimen_no_compatible: "Ese régimen no corresponde a ese tipo de RFC.", cp_invalido: "El código postal debe tener 5 dígitos.",
  razon_requerida: "Falta el nombre o razón social (tal cual la constancia, sin «S.A. de C.V.»).", uso_invalido: "Uso de CFDI no válido.",
  correo_invalido: "El correo no es válido.", serie_invalida: "La serie solo admite letras y números (máx. 10).",
  tasa_invalida: "El IVA debe ser 16 %, 8 % o 0 %.", venta_no_encontrada: "No encontré esa venta.",
  venta_no_pagada: "Solo se facturan ventas pagadas completas (lo fiado o con abono, todavía no).",
  venta_formas_mixtas: "Esa venta tiene varias formas de pago.", fuera_de_mes: "Solo se facturan ventas del mes en curso.",
  venta_sin_precio: "Esa venta tiene productos sin precio.", ya_facturada: "Esa venta ya tiene factura.",
  ya_timbrando: "Esa factura se está timbrando. Si tarda, revisa en tu panel de Facturama antes de reintentar.",
  sin_cuenta: "Conecta tu cuenta de Facturama en «Tus cuentas».", cuenta_con_error: "Revisa tu cuenta de Facturama en «Tus cuentas».",
  facturama_credenciales: "Facturama no aceptó el usuario o la contraseña.", facturama_perfil_incompleto: "Completa tus datos fiscales (RFC, razón social, régimen y código postal) en tu panel de Facturama y vuelve a conectar.",
  credenciales_invalidas: "Escribe el usuario y la contraseña de tu cuenta de Facturama.", sin_permiso_factura: "Solo el dueño conecta o desconecta Facturama.",
  sin_permiso_cancelar: "Solo el dueño o un encargado cancela facturas.", no_cancelable: "Solo se cancela una factura timbrada.",
  motivo_invalido: "Elige el motivo de la cancelación.", factura_no_encontrada: "No encontré esa factura.",
  venta_facturada: "Esa venta tiene factura. Cancela primero la factura.", no_liberable: "Esa factura no está atorada.",
  cancelacion_rechazada: "La cancelación no procedió: la factura sigue vigente ante el SAT.",
  timbrada_sin_guardar: "La factura SÍ se timbró, pero no se pudo guardar aquí. No la repitas: búscala en tu panel de Facturama.",
  uso_no_compatible: "Ese uso del CFDI no lo permite el régimen del cliente. Con «Sin obligaciones fiscales» o «Sueldos» va S01.",
  "factura_invalida:uso_no_compatible": "Ese uso del CFDI no lo permite el régimen del cliente. Con «Sin obligaciones fiscales» o «Sueldos» va S01.",
  facturacion_apagada: "La facturación todavía no está disponible.", cantidad_invalida: "Revisa las cantidades.", sin_conceptos: "La venta no tiene productos.",
};
export const mensajeFactura = (c: string): string =>
  MENSAJES_FACTURA[c] ?? (c.startsWith("factura_invalida:") ? `Revisa los datos de la factura (${c.slice(17)}).` : c.startsWith("facturama_") ? `Facturama respondió con un error (${c.slice(10)}). Revisa tu panel de Facturama.` : "No se pudo facturar. Intenta de nuevo.");
