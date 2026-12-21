import type { Retencion, Traslado } from "./calculo";
import type { Concepto, FacturaEntrada } from "./cfdi";
import { esCodigoPostal, normalizarRfc, REGIMENES, regimenCompatible, RFC_GENERICO_EXTRANJERO, tipoDeRfc, usoCompatible, USOS_CFDI } from "./validar";

/**
 * Puro: de las filas guardadas (emisor, cliente, productos) a una `FacturaEntrada` lista para `aCuerpoFacturama`,
 * y validación de lo que escribe la persona en las pantallas. Sin red ni base: se prueba en tests/.
 */
export type EmisorFila = { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; serie: string | null };
export type ClienteFila = { rfc: string; razon_social: string; regimen_fiscal: string; codigo_postal: string; uso_cfdi: string; residencia_fiscal?: string | null };
export type ProductoFila = { id: string; descripcion: string; clave_prod_serv: string; clave_unidad: string; precio_sin_iva: number; objeto_imp: string; iva_tasa: number | null };
export type Linea = { productoId: string; cantidad: number; descuento?: number };

/** Retención de ISR que hace una persona moral a una persona física en RESICO (art. 113-J LISR). Confirmar con el contador. */
export const RETENCION_ISR_RESICO = 0.0125;

/** Traslados y retenciones de un concepto. IVA a la tasa del producto (16 % por omisión); en RESICO (626) persona
 *  física que factura a una persona moral, retención de ISR del 1.25 % si `retenerIsr` no es false. */
export function impuestosDe(p: Pick<ProductoFila, "objeto_imp" | "iva_tasa">, emisor: Pick<EmisorFila, "rfc" | "regimen_fiscal">, cliente: Pick<ClienteFila, "rfc">, retenerIsr = true): { traslados: Traslado[]; retenciones: Retencion[] } {
  if (p.objeto_imp !== "02") return { traslados: [], retenciones: [] };
  const traslados: Traslado[] = [{ impuesto: "IVA", tasa: p.iva_tasa ?? 0.16 }];
  const retenciones: Retencion[] = [];
  if (retenerIsr && aplicaRetencionResico(emisor, cliente)) retenciones.push({ impuesto: "ISR", tasa: RETENCION_ISR_RESICO });
  return { traslados, retenciones };
}

export function aplicaRetencionResico(emisor: Pick<EmisorFila, "rfc" | "regimen_fiscal">, cliente: Pick<ClienteFila, "rfc">): boolean {
  return emisor.regimen_fiscal === "626" && tipoDeRfc(emisor.rfc) === "fisica" && tipoDeRfc(cliente.rfc) === "moral";
}

export function armarFactura(args: {
  emisor: EmisorFila; cliente: ClienteFila; productos: ProductoFila[]; lineas: Linea[];
  formaPago: string; metodoPago: "PUE" | "PPD"; retenerIsr?: boolean;
}): FacturaEntrada {
  const porId = new Map(args.productos.map((p) => [p.id, p]));
  const conceptos: Concepto[] = args.lineas.map((l) => {
    const p = porId.get(l.productoId);
    if (!p) throw new Error("producto_no_encontrado");
    if (!(Number.isFinite(l.cantidad) && l.cantidad > 0 && l.cantidad <= 1_000_000)) throw new Error("cantidad_invalida");
    const { traslados, retenciones } = impuestosDe(p, args.emisor, args.cliente, args.retenerIsr ?? true);
    return {
      claveProdServ: p.clave_prod_serv, claveUnidad: p.clave_unidad, descripcion: p.descripcion,
      cantidad: l.cantidad, precioUnitario: Number(p.precio_sin_iva), descuento: l.descuento || undefined,
      objetoImp: p.objeto_imp as Concepto["objetoImp"], traslados, retenciones,
    };
  });
  return {
    emisor: { rfc: args.emisor.rfc, razonSocial: args.emisor.razon_social, regimenFiscal: args.emisor.regimen_fiscal, codigoPostal: args.emisor.codigo_postal },
    receptor: { rfc: args.cliente.rfc, razonSocial: args.cliente.razon_social, regimenFiscal: args.cliente.regimen_fiscal, codigoPostal: args.cliente.codigo_postal, usoCfdi: args.cliente.uso_cfdi, residenciaFiscal: args.cliente.residencia_fiscal ?? undefined },
    conceptos, serie: args.emisor.serie ?? undefined, formaPago: args.formaPago, metodoPago: args.metodoPago,
  };
}

// --- Validación de formularios (devuelve el dato limpio o un código de error) ---

type R<T> = { ok: true; v: T } | { ok: false; codigo: string };
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "").slice(0, max);
/** El SAT exige la razón social en mayúsculas y sin el régimen societario («S.A. de C.V.»); aquí solo se pasa a mayúsculas. */
const razon = (v: unknown) => txt(v, 250).toUpperCase();

export function limpiarEmisor(b: Record<string, unknown>): R<EmisorFila> {
  const rfc = normalizarRfc(txt(b.rfc, 13));
  const t = tipoDeRfc(rfc);
  if (!t || t === "generico") return { ok: false, codigo: "rfc_invalido" };
  const regimen = txt(b.regimen_fiscal, 3);
  if (!regimenCompatible(regimen, rfc)) return { ok: false, codigo: "regimen_no_compatible" };
  const cp = txt(b.codigo_postal, 5);
  if (!esCodigoPostal(cp)) return { ok: false, codigo: "cp_invalido" };
  const razon_social = razon(b.razon_social);
  if (!razon_social) return { ok: false, codigo: "razon_requerida" };
  const serie = txt(b.serie, 10).toUpperCase() || null;
  if (serie && !/^[A-Z0-9]{1,10}$/.test(serie)) return { ok: false, codigo: "serie_invalida" };
  return { ok: true, v: { rfc, razon_social, regimen_fiscal: regimen, codigo_postal: cp, serie } };
}

export function limpiarCliente(b: Record<string, unknown>): R<ClienteFila & { correo: string | null }> {
  const rfc = normalizarRfc(txt(b.rfc, 13));
  if (!tipoDeRfc(rfc)) return { ok: false, codigo: "rfc_invalido" };
  const regimen = txt(b.regimen_fiscal, 3);
  if (!regimenCompatible(regimen, rfc)) return { ok: false, codigo: "regimen_no_compatible" };
  const cp = txt(b.codigo_postal, 5);
  if (!esCodigoPostal(cp)) return { ok: false, codigo: "cp_invalido" };
  const razon_social = razon(b.razon_social);
  if (!razon_social) return { ok: false, codigo: "razon_requerida" };
  const uso = txt(b.uso_cfdi, 4).toUpperCase();
  if (!(USOS_CFDI as readonly string[]).includes(uso)) return { ok: false, codigo: "uso_invalido" };
  if (!usoCompatible(uso, regimen, rfc)) return { ok: false, codigo: "uso_no_compatible" };
  const pais = txt(b.residencia_fiscal, 3).toUpperCase() || null;
  if (pais && !/^[A-Z]{3}$/.test(pais)) return { ok: false, codigo: "pais_invalido" };
  const correo = txt(b.correo, 200).toLowerCase() || null;
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { ok: false, codigo: "correo_invalido" };
  return { ok: true, v: { rfc, razon_social, regimen_fiscal: regimen, codigo_postal: cp, uso_cfdi: uso, correo, residencia_fiscal: rfc === RFC_GENERICO_EXTRANJERO ? pais : null } };
}

export function limpiarProducto(b: Record<string, unknown>): R<Omit<ProductoFila, "id">> {
  const descripcion = txt(b.descripcion, 1000);
  if (!descripcion) return { ok: false, codigo: "descripcion_requerida" };
  const clave = txt(b.clave_prod_serv, 8);
  if (!/^\d{8}$/.test(clave)) return { ok: false, codigo: "clave_invalida" };
  const unidad = txt(b.clave_unidad, 3).toUpperCase();
  if (!/^[A-Z0-9]{2,3}$/.test(unidad)) return { ok: false, codigo: "unidad_invalida" };
  const precio = Number(b.precio_sin_iva);
  if (!(Number.isFinite(precio) && precio >= 0 && precio <= 100_000_000)) return { ok: false, codigo: "precio_invalido" };
  const objeto = txt(b.objeto_imp, 2) || "02";
  if (!["01", "02", "03", "04"].includes(objeto)) return { ok: false, codigo: "objeto_invalido" };
  const tasaRaw = b.iva_tasa === undefined || b.iva_tasa === "" ? 0.16 : Number(b.iva_tasa);
  if (![0, 0.08, 0.16].includes(tasaRaw)) return { ok: false, codigo: "tasa_invalida" };
  return { ok: true, v: { descripcion, clave_prod_serv: clave, clave_unidad: unidad, precio_sin_iva: Math.round(precio * 1e6) / 1e6, objeto_imp: objeto, iva_tasa: objeto === "02" ? tasaRaw : null } };
}

export const nombreRegimen = (c: string) => REGIMENES[c]?.nombre ?? c;

/** Mensajes en español para los códigos que ve la persona. */
export const MENSAJES: Record<string, string> = {
  "factura_invalida:publico_requiere_616": "«Público en general» lleva régimen 616.",
  "factura_invalida:publico_requiere_s01": "«Público en general» lleva uso S01 (sin efectos fiscales).",
  "factura_invalida:publico_cp_del_emisor": "«Público en general» lleva el mismo código postal del emisor.",
  uso_no_compatible: "Ese uso del CFDI no lo permite su régimen. Con «Sin obligaciones fiscales» o «Sueldos» va S01.",
  "factura_invalida:uso_no_compatible": "Ese uso del CFDI no lo permite el régimen del cliente. Con «Sin obligaciones fiscales» o «Sueldos» va S01.",
  "factura_invalida:extranjero_requiere_616": "Un cliente extranjero lleva régimen 616.", "factura_invalida:extranjero_requiere_s01": "Un cliente extranjero lleva uso S01.",
  "factura_invalida:extranjero_cp_del_emisor": "Un cliente extranjero lleva el código postal del emisor.", pais_invalido: "El país va con 3 letras (USA, ESP, COL).",
  posible_duplicada: "Ya hay una factura igual (mismo cliente y total) de las últimas 24 horas.", timbrada_sin_guardar: "La factura SÍ se timbró, pero no se pudo guardar aquí. No la repitas: se recupera sola en la siguiente revisión.",
  en_revision: "Facturama no contestó y no sabemos si se timbró. No la repitas: se revisa sola en unos minutos.",
  otro_ambiente: "Esa factura es del otro ambiente (pruebas o producción).", tiene_relacionadas: "Primero cancela sus complementos de pago y notas de crédito.",
  cancelacion_rechazada: "El cliente rechazó la cancelación ante el SAT: la factura sigue vigente.", no_encontrado: "No encontré esa factura.",
  cobro_no_encontrado: "No encontré ese cobro.", cobro_ocupado: "Ese cobro ya se está facturando o ya tiene factura.", sin_datos_cliente: "Ese cobro no tiene datos fiscales del cliente.",
  falta_clave: "Falta la clave de producto o servicio del SAT en los ajustes.", otra_moneda: "Solo se facturan aquí cobros en pesos.", devuelto: "Ese cobro se devolvió completo.",
  monto_invalido: "Monto no válido.", impuestos_mixtos: "Esa factura mezcla tasas: haz la nota de crédito en Facturama.", no_es_ppd: "Solo las facturas PPD llevan complemento de pago.",
  pago_mayor_al_saldo: "El pago es mayor que lo que falta por pagar.", fecha_invalida: "Fecha no válida.", mes_invalido: "Mes no válido.", mes_abierto: "Ese mes todavía no termina.",
  nada_que_facturar: "No hay cobros sin factura en ese mes.", correo_no_enviado: "Facturama no pudo mandar el correo.", sin_correo: "Ese cliente no tiene correo.",
  no_se_timbro: "Se cortó la conexión y Facturama confirma que no se timbró. Si era de un cobro, se reintenta solo; si la hiciste a mano, repítela.",
  facturama_400: "Facturama o el SAT rechazaron los datos: revisa RFC, nombre, régimen y código postal contra la constancia.",
  facturama_401: "Facturama no aceptó las llaves: revisa FACTURAMA_USER y FACTURAMA_PASSWORD en Vercel.", facturama_402: "Tu cuenta de Facturama no tiene timbres disponibles.",
  concepto_requerido: "Falta el concepto.", retencion_invalida: "Elige qué hacer con la retención.", falta_configurar: "Faltan pasos por configurar antes de encenderlo.",
  nota_solo_individual: "La nota de crédito es para facturas a un cliente. Si es de la global, cancélala o consulta a tu contador.", error_guardar: "No se pudo guardar.",
  rfc_invalido: "El RFC no es válido.", regimen_no_compatible: "Ese régimen no corresponde a ese tipo de RFC.",
  cp_invalido: "El código postal debe tener 5 dígitos.", razon_requerida: "Falta la razón social (tal cual la constancia).",
  serie_invalida: "La serie solo admite letras y números (máx. 10).", uso_invalido: "Uso de CFDI no válido.",
  correo_invalido: "El correo no es válido.", descripcion_requerida: "Falta la descripción.",
  clave_invalida: "La clave de producto o servicio del SAT tiene 8 dígitos.", unidad_invalida: "Clave de unidad no válida (p. ej. E48).",
  precio_invalido: "Precio no válido.", objeto_invalido: "Objeto de impuesto no válido.", tasa_invalida: "La tasa de IVA debe ser 0, 8 % o 16 %.",
  producto_no_encontrado: "Uno de los conceptos ya no existe.", cantidad_invalida: "Cantidad no válida.",
  sin_emisor: "Primero guarda los datos del emisor.", cliente_no_encontrado: "El cliente no existe.", sin_conceptos: "Agrega al menos un concepto.",
  facturama_sin_llaves: "Faltan FACTURAMA_USER y FACTURAMA_PASSWORD en Vercel.", no_cancelable: "Solo se cancela una factura timbrada.",
  motivo_invalido: "Motivo de cancelación no válido.", falta_uuid_sustituto: "El motivo 01 pide el folio fiscal (UUID) de la factura que la sustituye.",
  sin_base: "La base de datos no está disponible.", ya_timbrando: "Esa factura ya se está timbrando.",
};
export const mensaje = (c: string) => MENSAJES[c] ?? (c.startsWith("factura_invalida:") ? `Factura inválida (${c.slice(17)}).` : c.startsWith("facturama_") ? `Facturama respondió con error (${c}).` : `Error (${c}).`);
