/**
 * Giro que la persona eligió en /asistente (inventario, pedidos o citas). Sin dependencias: lo usan la página
 * (enlace a WhatsApp con el texto prellenado) y el servidor (reconocer ese texto y saludar según el giro).
 */
import type { Giro } from "./demo-core";

export type { Giro };

export const esGiroAlta = (v: unknown): v is Giro => v === "inventario" || v === "pedidos" || v === "citas";

export const WA_ASISTENTE_NUMERO = "523329621602";
export const WA_ASISTENTE_VISIBLE = "+52 33 2962 1602";

/** Texto prellenado por giro. «demo inventario» es la palabra de alta de siempre. */
export const PALABRA_GIRO: Record<Giro, string> = { inventario: "demo inventario", pedidos: "demo pedidos", citas: "demo citas" };

export function enlaceWhatsappAlta(giro: Giro | null | undefined): string {
  return `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(PALABRA_GIRO[giro ?? "inventario"])}`;
}

const sinAcentos = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Giro del texto prellenado («demo pedidos», «demo ventas», «demo citas», «demo agenda», «demo inventario»). */
export function giroDePalabraAlta(texto: string): Giro | null {
  const t = sinAcentos(texto);
  if (/\bdemo (pedidos?|ventas?)\b/.test(t)) return "pedidos";
  if (/\bdemo (citas?|agenda)\b/.test(t)) return "citas";
  if (/\bdemo inventarios?\b/.test(t)) return "inventario";
  return null;
}

/** Lo que se guarda como «qué quiere registrar» cuando el giro ya lo dice. */
export const QUE_REGISTRAR_GIRO: Record<Giro, string> = {
  inventario: "Inventario: lo que entra, lo que sale y lo que queda",
  pedidos: "Pedidos y ventas: quién pidió, cuánto y quién debe",
  citas: "Citas y recordatorios con sus clientes",
};
