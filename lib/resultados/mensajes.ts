/** Mensajes de Resultados para la pantalla (puro). */
const M: Record<string, string> = {
  no_encontrado: "Ese movimiento ya no está. Actualiza la página.", error_guardar: "No se pudo guardar. Intenta otra vez.", sin_base: "No hay conexión con la base.",
  monto_invalido: "Revisa el monto.", iva_invalido: "El IVA no puede pasar del 16 % del precio.", fecha_invalida: "Revisa la fecha: no puede ser futura.", tercero_requerido: "Escribe a quién.", categoria_invalida: "Elige una categoría.",
  dia_invalido: "El día va del 1 al 31.", desde_invalido: "Revisa desde qué mes.", tc_invalido: "El tipo de cambio va entre 5 y 60 pesos.",
  falta_emisor: "Primero guarda tus datos de emisor en Facturación: con tu RFC sé si una factura es gasto o ingreso.", otro_rfc: "No está a tu nombre.",
  no_es_cfdi: "No es una factura del SAT.", sin_timbre: "No está timbrada.", complemento_pago: "Es un complemento de pago: sube la factura original.", nomina: "Es un recibo de nómina: anótalo a mano en Sueldos.", traslado: "Es una carta de traslado, no un gasto.", moneda_sin_tc: "Está en otra moneda y no trae tipo de cambio.",
  no_es_recibo: "No parece un recibo o no se lee el total.", lectura_fallo: "No se pudo leer. Intenta otra vez o anótalo a mano.", limite: "Llegaste al límite de lecturas de hoy. Los XML siguen funcionando.",
  archivo_no_admitido: "Solo XML, ZIP con XML, PDF o foto.", archivo_grande: "Pesa demasiado.", zip_invalido: "No se pudo abrir el ZIP.", repetido: "Ya lo habías subido.", ya_en_facturacion: "La hiciste en Facturación: ya cuenta como ingreso.",
};
export const mensajeRes = (c: string): string => M[c] ?? "No se pudo. Intenta otra vez.";
