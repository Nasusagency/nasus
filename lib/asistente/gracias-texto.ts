import { PLANES, mxn, type PlanId } from "./planes";

/**
 * Mensaje de «gracias por suscribirte» (texto puro, sin datos personales): solo quien YA contrató con tarjeta o
 * PayPal lo recibe; quien prueba gratis por WhatsApp no. Se manda una sola vez, cuando el proveedor confirma
 * la suscripción (webhook), y solo si el dueño habló con su asistente hace menos de 23 h.
 */
export function textoGracias(i: { plan: PlanId; proveedor: "mercadopago" | "paypal" | "stripe" | null; precio: number | null; pruebaVenceAt: string | null; cambiaEl?: string | null; ahora?: number }): string {
  const nombre = PLANES.find((p) => p.id === i.plan)?.nombre ?? "";
  const via = i.proveedor === "paypal" ? "PayPal" : i.proveedor === "stripe" ? "Stripe" : i.proveedor === "mercadopago" ? "Mercado Pago" : "tu método de pago";
  const ahora = i.ahora ?? Date.now();
  const vence = i.pruebaVenceAt ? Date.parse(i.pruebaVenceAt) : NaN;
  const enPrueba = Number.isFinite(vence) && vence > ahora;
  const fecha = enPrueba ? new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(vence)) : null;
  const cobro = i.precio ? mxn(i.precio) : null;
  const dia = (iso: string) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(iso));
  const linea2 = i.cambiaEl
    ? `Conservas tu plan actual hasta el ${dia(i.cambiaEl)}; ese día cambias a ${nombre}${cobro ? ` y se hace el primer cobro de ${cobro} al mes` : ""}.`
    : enPrueba
    ? `Tus 5 días gratis siguen hasta el ${fecha}${cobro ? `; ese día se hace el primer cobro de ${cobro} al mes` : ""}. Hasta entonces no se cobra nada.`
    : `Tu plan ya está activo${cobro ? ` (${cobro} al mes)` : ""}.`;
  return `🎉 ¡Muchas gracias por suscribirte a Nasus Assistant ${nombre}!\nTu suscripción con ${via} quedó registrada. ${linea2}\nPuedes cancelar cuando quieras escribiendo CANCELAR MEMBRESÍA. Para ver tu panel escribe TABLERO.`;
}
