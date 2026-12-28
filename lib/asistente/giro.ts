/**
 * Giro que la persona eligió en /asistente (inventario, pedidos o citas). Sin dependencias: lo usan la página
 * (enlace a WhatsApp con el texto prellenado) y el servidor (reconocer ese texto y saludar según el giro).
 */
import type { Giro } from "./demo-core";

export type { Giro };

export const esGiroAlta = (v: unknown): v is Giro => v === "inventario" || v === "pedidos" || v === "citas";

export const WA_ASISTENTE_NUMERO = "523329621602";
export const WA_ASISTENTE_VISIBLE = "+52 33 2962 1602";

/**
 * Texto prellenado por giro: una frase que una persona sí manda (no una contraseña). La prueba empieza con
 * cualquier mensaje con intención de probar (`esIntencionPrueba`); «demo inventario» sigue sirviendo.
 */
export const TEXTO_PRUEBA = "Hola, quiero probar Nasus Assistant 5 días gratis";
export const PALABRA_GIRO: Record<Giro, string> = {
  inventario: `${TEXTO_PRUEBA} para mi inventario`,
  pedidos: `${TEXTO_PRUEBA} para mis pedidos y ventas`,
  citas: `${TEXTO_PRUEBA} para mis citas`,
};

export function enlaceWhatsappAlta(giro: Giro | null | undefined): string {
  return `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(giro ? PALABRA_GIRO[giro] : TEXTO_PRUEBA)}`;
}

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Giro de lo que escribió: el texto prellenado nuevo («…para mis pedidos y ventas») o el viejo («demo pedidos»). */
export function giroDePalabraAlta(texto: string): Giro | null {
  const t = sinAcentos(texto);
  if (/\bdemo (pedidos?|ventas?)\b/.test(t)) return "pedidos";
  if (/\bdemo (citas?|agenda)\b/.test(t)) return "citas";
  if (/\bdemo inventarios?\b/.test(t)) return "inventario";
  if (!esIntencionPrueba(t)) return null;
  if (/\b(pedidos?|ventas?)\b/.test(t)) return "pedidos";
  if (/\b(citas?|agenda)\b/.test(t)) return "citas";
  if (/\binventarios?\b/.test(t)) return "inventario";
  return null;
}

/**
 * ¿Quiere probar Nasus Assistant? (el texto prellenado aunque lo edite). Estricto a propósito: el 1602 también
 * atiende prospectos de la agencia. Además, fuera de «demo …», solo cuenta en el primer contacto (ver agente).
 */
export function esIntencionPrueba(texto: string): boolean {
  const t = sinAcentos(texto);
  return (/\bnasus assistant\b/.test(t) && /\b(probar|probarlo|prueba|gratis|demo)\b/.test(t))
    || /\bdemo (inventarios?|pedidos?|ventas?|citas?|agenda)\b/.test(t);
}

/** ¿Es el texto de nuestros botones tal cual (con su «para mis citas» o lo que siga)? Vale aunque ya hubiera escrito antes. */
export function esTextoPrueba(texto: string): boolean {
  return new RegExp(`^${sinAcentos(TEXTO_PRUEBA).replace(",", ",?")}(?: para mi inventario| para mis pedidos y ventas| para mis citas)?[.!]?$`).test(sinAcentos(texto));
}

/**
 * ¿La campaña del anuncio clic-a-WhatsApp es de Nasus Assistant? Se reconoce por el nombre de la campaña en
 * Meta (o el titular del anuncio si no hay token): debe decir «Nasus Assistant». «WhatsApp Assistant» o
 * «asistente» a secas no cuentan (son de la agencia), así un anuncio de la agencia nunca mete a un prospecto en una prueba.
 */
export function esCampanaAsistente(nombre: string | null | undefined): boolean {
  if (!nombre) return false;
  return /\bnasus ?assistant\b/.test(sinAcentos(nombre).replace(/[_\-·|]+/g, " "));
}

/** Lo que se guarda como «qué quiere registrar» cuando el giro ya lo dice. */
export const QUE_REGISTRAR_GIRO: Record<Giro, string> = {
  inventario: "Inventario: lo que entra, lo que sale y lo que queda",
  pedidos: "Pedidos y ventas: quién pidió, cuánto y quién debe",
  citas: "Citas y recordatorios con sus clientes",
};
