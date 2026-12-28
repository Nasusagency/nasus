import "server-only";
import { EJEMPLOS_GIRO, PRUEBA_DIAS, PRUEBA_MOVIMIENTOS } from "./core";
import { PRECIO_BASICA_DEFAULT, planPorId, precioBasicaHoy, type PlanId } from "./planes";
import type { Giro } from "./giro";

/**
 * Bloque del correo de bienvenida (plantilla asistente_bienvenida): lo que puede hacer con el asistente según
 * su giro y lo que incluye su plan. Sale de planes.ts y de los ejemplos de WhatsApp, para no repetir textos.
 */
export function bloqueBienvenidaPlan(plan: PlanId, giro: Giro | null, conTarjeta: boolean): string {
  const info = planPorId(plan) ?? planPorId("basica")!;
  const precio = precioBasicaHoy(Number(process.env.ASISTENTE_PRECIO_MXN) || PRECIO_BASICA_DEFAULT);
  const condiciones = plan === "basica"
    ? conTarjeta
      ? `Tu prueba: ${PRUEBA_DIAS} días gratis. Después ${"$"}${precio} al mes con la tarjeta que registraste; cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA.`
      : `Tu prueba: ${PRUEBA_DIAS} días gratis y hasta ${PRUEBA_MOVIMIENTOS} movimientos.`
    : `Tu prueba: ${PRUEBA_DIAS} días gratis. Lo acomodas a tu negocio escribiéndole a tu asistente; si quieres ayuda de una persona, pídesela ahí mismo.`;
  return [
    "Escríbele al asistente como a un empleado:",
    EJEMPLOS_GIRO[giro ?? "inventario"].join("\n"),
    `Tu plan ${info.nombre} incluye:\n${info.incluye.map((l) => `• ${l}`).join("\n")}\n${info.soporte}.`,
    "En WhatsApp escribe TABLERO para ver tu inventario y bajar Excel o PDF, y CONTRASEÑA para protegerlo.",
    condiciones,
  ].join("\n\n");
}
