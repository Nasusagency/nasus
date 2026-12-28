import "server-only";
import * as store from "./store";
import { cancelarSuscripcion, consultarDe, metodosPago, precioCobroPlan, type Proveedor } from "./suscripcion";
import { administrado, diasPrimerCobro, esBajada, fechaLarga, notaPrimerCobro, textoCancelada, textoPagar } from "./membresia";
import { ACCESO_MINUTOS, crearEnlaceAcceso } from "./sesion";
import { PLANES, mxn, type PlanId } from "./planes";

/** Pagar, cambiar de plan y cancelar sin que nadie de Nasus intervenga. Lo usan WhatsApp y el tablero. */

export interface OpcionMembresia { id: PlanId; nombre: string; precio: string; metodos: Proveedor[]; dias: number; nota: string; actual: boolean; boton: string }

export function opcionesMembresia(e: store.Espacio, ahora: number = Date.now()): OpcionMembresia[] {
  if (administrado(e)) return [];
  const precios = { basica: precioCobroPlan("basica") ?? 0, pro: precioCobroPlan("pro") ?? 0, promax: precioCobroPlan("promax") ?? 0 };
  // Los planes de PayPal traen siempre 5 días gratis: solo se ofrece a quien nunca ha pagado (o si no hay otra forma).
  const primera = !e.activado_at && (!e.mp_estado || e.mp_estado === "pending");
  return PLANES.flatMap((p) => {
    const todos = metodosPago(p.id), sinPaypal = todos.filter((m) => m !== "paypal");
    const metodos = primera || !sinPaypal.length ? todos : sinPaypal;
    if (!metodos.length || !precios[p.id]) return [];
    // Ya la está pagando: no se vuelve a cobrar. Si tiene programado bajar de plan, puede quedarse con el que tiene.
    const actual = p.id === e.plan, pagada = e.mp_estado === "authorized" && p.id === (e.plan_siguiente ?? e.plan);
    const dias = diasPrimerCobro(e, p.id, precios, ahora);
    return [{ id: p.id, nombre: p.nombre, precio: mxn(precios[p.id]), metodos: pagada ? [] : metodos, dias, nota: pagada ? "Es la que ya tienes pagada." : notaPrimerCobro(e, p.id, dias, ahora), actual,
      boton: actual || e.estado !== "activo" ? `Activar ${p.nombre}` : esBajada(e.plan, p.id) ? `Bajar a ${p.nombre}` : `Subir a ${p.nombre}` }];
  });
}

/** Lo que tiene hoy, en una frase, para el tablero. */
export function estadoMembresia(e: store.Espacio): string {
  if (administrado(e)) return "Tu plan lo lleva directamente el equipo de Nasus.";
  const sigue = e.plan_siguiente && e.plan_siguiente_at ? ` El ${fechaLarga(e.plan_siguiente_at)} cambias a ${PLANES.find((p) => p.id === e.plan_siguiente)?.nombre}.` : "";
  if (e.estado === "activo") {
    if (e.mp_estado === "paused") return `No pasó tu último pago.${e.acceso_hasta ? ` Todo sigue funcionando hasta el ${fechaLarga(e.acceso_hasta)}.` : ""} Paga aquí con otra tarjeta u otra forma.`;
    if (e.mp_estado === "cancelled") return `Cancelaste tu membresía. La tienes hasta el ${e.acceso_hasta ? fechaLarga(e.acceso_hasta) : "día de hoy"} y no se te va a cobrar.`;
    return `Tu membresía está activa.${sigue}`;
  }
  if (e.estado === "prueba" && Date.parse(e.prueba_vence_at) > Date.now()) return e.mp_estado === "authorized" ? `Tu pago ya está registrado. El primer cobro es cuando termine tu prueba, el ${fechaLarga(e.prueba_vence_at)}.` : `Estás en prueba hasta el ${fechaLarga(e.prueba_vence_at)}.`;
  return "Tu acceso terminó. Tus datos siguen guardados: paga y sigues donde te quedaste.";
}

/** Respuesta a PAGAR: planes y un enlace de un solo uso que abre directo su Membresía. En el chat del tablero, la página misma. */
export async function responderPagar(e: store.Espacio, miembroId: string, web: boolean): Promise<string> {
  const opciones = opcionesMembresia(e);
  if (!opciones.length) return "Tu plan lo lleva directamente el equipo de Nasus. Si quieres cambiarlo, escribe «quiero hablar con una persona de Nasus».";
  const pagina = `${(process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "")}/asistente/${e.token}/ajustes#membresia`;
  const acceso = web ? null : await crearEnlaceAcceso(e, miembroId).catch(() => null);
  return textoPagar({ nombrePlan: PLANES.find((p) => p.id === e.plan)?.nombre ?? "Básica", e, opciones, enlace: acceso ? `${acceso}&a=membresia` : pagina, unSoloUso: !!acceso, minutos: ACCESO_MINUTOS });
}

/** Cancela lo que esté cobrando (y el pago a medias, si hay). Lo ya pagado se respeta. Devuelve qué decirle. */
export async function cancelarMembresia(e: store.Espacio): Promise<string> {
  const fallo = "No pude cancelarla ahora. Inténtalo de nuevo en unos minutos o escribe «quiero hablar con una persona de Nasus».";
  if (e.cambio_id && e.cambio_ref) {
    if (!(await cancelarSuscripcion(e.cambio_id, e.cambio_proveedor))) return fallo;
    await store.olvidarCambio(e.id, e.cambio_ref);
  }
  if (administrado(e)) return "Tu plan lo lleva directamente el equipo de Nasus. Para cancelarlo escribe «quiero hablar con una persona de Nasus».";
  if (!e.mp_preapproval_id || !e.pago_ref || !e.mp_estado) return "No tienes una membresía activa: no se te está cobrando nada.";
  if (e.mp_estado === "cancelled") return e.estado === "activo" && e.acceso_hasta ? `Tu membresía ya está cancelada: no se te va a cobrar. La tienes hasta el ${fechaLarga(e.acceso_hasta)}.` : "Tu membresía ya está cancelada: no se te está cobrando nada.";
  // Antes de cancelar se pregunta hasta cuándo pagó: después algunos proveedores ya no lo dicen.
  if (e.mp_estado === "authorized") {
    const s = await consultarDe(e.mp_preapproval_id, e.pago_proveedor).catch(() => null);
    if (s?.estado === "authorized" && s.hasta) await store.aplicarEstadoSuscripcion(e.pago_ref, "authorized", s.hasta);
  }
  if (!(await cancelarSuscripcion(e.mp_preapproval_id, e.pago_proveedor))) return fallo;
  await store.aplicarEstadoSuscripcion(e.pago_ref, "cancelled");
  const queda = await store.getEspacio(e.id);
  return textoCancelada(queda, queda.acceso_hasta ?? null);
}
