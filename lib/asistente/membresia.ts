import type { Plan } from "./core";

/**
 * Membresía de Nasus Assistant, reglas puras (sin red ni base): cuándo es el primer cobro al pagar o cambiar de plan,
 * hasta cuándo queda acceso al cancelar o si falla un cobro, y qué frases son de pagar o cancelar.
 * La persona lo hace todo sola: nada de aquí necesita que alguien de Nasus intervenga.
 */
export type EstadoPago = "pending" | "authorized" | "paused" | "cancelled";
export interface EspacioPago {
  estado: "prueba" | "activo" | "vencido"; plan: Plan; prueba_vence_at: string; mp_estado?: EstadoPago | null;
  pagado_hasta?: string | null; acceso_hasta?: string | null; activado_at?: string | null; mp_preapproval_id?: string | null;
  plan_siguiente?: Plan | null; plan_siguiente_at?: string | null;
}
const DIA = 86_400_000;
/** Días que se conserva el acceso cuando un cobro falla, para que la persona lo arregle. */
export const DIAS_GRACIA = 5;
/** Tope de días antes del primer cobro (ningún periodo pagado dura más de un mes). */
const MAX_DIAS = 62;

const ORDEN: Record<Plan, number> = { basica: 0, pro: 1, promax: 2 };
export const esBajada = (de: Plan, a: Plan) => ORDEN[a] < ORDEN[de];
const ms = (iso: string | null | undefined): number => { const n = iso ? Date.parse(iso) : NaN; return Number.isFinite(n) ? n : 0; };

/** Fecha que manda un proveedor de pago → ISO; null si no se entiende o es absurda. */
export function fechaProveedor(v: unknown, ahora: number = Date.now()): string | null {
  const n = typeof v === "string" && v.length < 60 ? Date.parse(v) : NaN;
  return Number.isFinite(n) && Math.abs(n - ahora) < 400 * DIA ? new Date(n).toISOString() : null;
}

/** Próximo corte mensual contado desde que se activó (respaldo cuando el proveedor no dijo la fecha). */
export function siguienteCorte(activadoAt: string | null | undefined, ahora: number): number {
  const inicio = ms(activadoAt);
  if (!inicio || inicio > ahora) return ahora + 30 * DIA;
  const d = new Date(inicio);
  for (let m = 1; m < 600; m++) {
    const f = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, 1, d.getUTCHours(), d.getUTCMinutes()));
    const ultimo = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, 0)).getUTCDate();
    f.setUTCDate(Math.min(d.getUTCDate(), ultimo));
    if (f.getTime() > ahora) return f.getTime();
  }
  return ahora + 30 * DIA;
}

/** Hasta cuándo está pagado (o prometido) lo que tiene hoy. 0 = nada vigente. */
export function vigenteHasta(e: EspacioPago, ahora: number): number {
  if (e.estado === "prueba") return Math.max(0, ms(e.prueba_vence_at) > ahora ? ms(e.prueba_vence_at) : 0);
  if (e.estado !== "activo" || e.mp_estado === "paused") return 0; // con un cobro fallido no hay nada pagado por delante
  if (e.mp_estado === "cancelled") return ms(e.acceso_hasta) > ahora ? ms(e.acceso_hasta) : 0;
  return ms(e.pagado_hasta) > ahora ? ms(e.pagado_hasta) : siguienteCorte(e.activado_at, ahora);
}

/**
 * Días antes del primer cobro de la suscripción nueva. En prueba: los que le quedan. Mismo plan o uno menor: cuando
 * termine lo ya pagado. Plan mayor: lo que le quedaba pagado se convierte en días del plan nuevo (por valor), así
 * nadie paga doble ni se lleva un mes de Pro Max por el precio de Básica. Sin nada vigente: 0 (se cobra hoy).
 */
export function diasPrimerCobro(e: EspacioPago, nuevo: Plan, precio: Record<Plan, number>, ahora: number = Date.now()): number {
  const hasta = vigenteHasta(e, ahora);
  if (!hasta) return 0;
  const dias = (hasta - ahora) / DIA;
  if (e.estado === "activo" && ORDEN[nuevo] > ORDEN[e.plan]) {
    const valor = precio[nuevo] > 0 ? (dias * precio[e.plan]) / precio[nuevo] : 0;
    return Math.min(MAX_DIAS, Math.max(0, Math.round(valor)));
  }
  return Math.min(MAX_DIAS, Math.max(1, Math.ceil(dias)));
}

/** Al confirmarse el pago: el plan nuevo entra ya, salvo que baje de uno pagado (entra cuando termine lo pagado). */
export function planTrasPago(e: EspacioPago, nuevo: Plan, ahora: number = Date.now()): { plan?: Plan; plan_siguiente: Plan | null; plan_siguiente_at: string | null } {
  const hasta = vigenteHasta(e, ahora);
  if (e.estado === "activo" && hasta && esBajada(e.plan, nuevo)) return { plan_siguiente: nuevo, plan_siguiente_at: new Date(hasta).toISOString() };
  return { plan: nuevo, plan_siguiente: null, plan_siguiente_at: null };
}

/** Qué cambia en el espacio cuando el proveedor confirma un estado NUEVO de su suscripción. */
export function cambiosPorEstado(e: EspacioPago, estado: EstadoPago, hasta: string | null, ahora: number = Date.now()): { mp_estado: EstadoPago; pagado_hasta?: string | null; acceso_hasta?: string | null } {
  if (estado === "authorized") return { mp_estado: estado, acceso_hasta: null, ...(hasta ? { pagado_hasta: hasta } : {}) };
  if (e.estado !== "activo") return { mp_estado: estado };
  if (estado === "paused") return { mp_estado: estado, pagado_hasta: null, acceso_hasta: new Date(ahora + DIAS_GRACIA * DIA).toISOString() };
  if (estado === "cancelled") {
    // Venía de un cobro fallido: se queda la fecha de gracia. Si no, conserva lo que ya pagó.
    const fin = e.mp_estado === "paused" ? ms(e.acceso_hasta) || ahora : vigenteHasta({ ...e, mp_estado: "authorized" }, ahora);
    return { mp_estado: estado, acceso_hasta: new Date(fin).toISOString() };
  }
  return { mp_estado: estado };
}

/** «activo» sin suscripción: lo cobra el equipo de otra forma y no se cambia solo. */
export const administrado = (e: EspacioPago) => e.estado === "activo" && !e.mp_preapproval_id;

const limpio = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
const COSA = "(suscripcion|membresia|plan)";

/** Quiere pagar, renovar o cambiar SU plan. Frase completa: «pagarle a Don Juan» o «quiero pagar el flete» no entran. */
export function esPagar(texto: string): boolean {
  const t = limpio(texto).replace(/^(hola|oye|buenas) /, "").replace(/ (por favor|porfa|gracias)$/, "");
  return /^(pagar|quiero pagar|quiero pagarlo|como pago|como le pago|como puedo pagar|donde pago|renovar|quiero renovar|planes|ver planes|ver los planes|contratar|quiero contratar|quiero contratarlo|quiero suscribirme|suscribirme)$/.test(t)
    || new RegExp(`^(quiero |quisiera |como |puedo |me gustaria )?(pagar|pago|activar|activo|contratar|contrato|renovar|renuevo|cambiar|cambio|subir|subo|bajar|bajo)( de| a)?( mi| el| un| la)? ${COSA}( (basica|pro|pro max|promax))?$`).test(t)
    || /^(quiero |quisiera |cambiar a |cambiarme a |pasar a |pasarme a |quiero pasar a |quiero pasarme a |quiero cambiar a |quiero cambiarme a |subir a |quiero subir a |contratar |quiero contratar )(el )?(plan )?(basica|pro|pro max|promax)$/.test(t);
}

/** Quiere cancelar SU membresía. También como frase completa: nunca cancela por mencionarlo de paso. */
export function esCancelarMembresia(texto: string): boolean {
  const t = limpio(texto).replace(/^(hola|oye|buenas) /, "").replace(/ (por favor|porfa|gracias|ya)$/, "");
  return new RegExp(`^(quiero |quisiera |necesito |puedes |me puedes )?(cancelar|cancela|cancelame|cancelen|dar de baja|da de baja|darme de baja de)( mi| la| el)? ${COSA}( de nasus( assistant)?| de prueba)?$`).test(t)
    || new RegExp(`^ya no quiero( seguir con| continuar con| pagar)?( mi| la| el)? ${COSA}$`).test(t);
}

export const fechaLarga = (iso: string | number) => new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" }).format(new Date(iso));

/** Cuándo se cobra por primera vez, dicho a la persona antes de pagar. */
export function notaPrimerCobro(e: EspacioPago, nuevo: Plan, dias: number, ahora: number = Date.now()): string {
  if (!dias) return e.estado === "activo" && e.mp_estado === "authorized" ? "Se cobra hoy y empieza de inmediato. Tu suscripción anterior se cancela sola." : "Se cobra hoy y empieza de inmediato.";
  const cuando = fechaLarga(ahora + dias * DIA);
  if (e.estado === "prueba") return `Hoy no se cobra: el primer cobro es el ${cuando}, cuando termina tu prueba.`;
  if (esBajada(e.plan, nuevo)) return `Sigues con tu plan actual hasta el ${cuando}. Ese día cambia y se hace el primer cobro.`;
  if (nuevo === e.plan) return `Ya tienes pagado hasta el ${cuando}: ese día es el siguiente cobro.`;
  return `Empieza de inmediato. Lo que ya habías pagado te cubre ${dias} ${dias === 1 ? "día" : "días"}: el primer cobro es el ${cuando}.`;
}

export function textoCancelada(e: EspacioPago, accesoHasta: string | null): string {
  const conserva = e.estado === "activo"
    ? accesoHasta && Date.parse(accesoHasta) > Date.now() ? `Lo que ya pagaste se respeta: sigues con tu plan hasta el ${fechaLarga(accesoHasta)}.` : "Tu plan termina hoy."
    : e.estado === "prueba" ? "Puedes seguir usando tu prueba hasta que termine." : "";
  return `Listo, cancelé tu membresía: ya no se te va a cobrar. ${conserva} Tus datos se conservan.\n\n¿Nos cuentas en una frase qué faltó? Nos ayuda a mejorar. Si quieres volver, escribe PAGAR.`.replace(/ {2,}/g, " ");
}

export function textoPagoFallido(accesoHasta: string | null): string {
  return `No pasó el pago de tu membresía de Nasus Assistant. ${accesoHasta ? `Tu asistente sigue funcionando hasta el ${fechaLarga(accesoHasta)}. ` : ""}Escribe PAGAR para arreglarlo con otra tarjeta u otra forma de pago.`;
}

export interface OpcionPlan { id: Plan; nombre: string; precio: string }
export function textoPagar(i: { nombrePlan: string; e: EspacioPago; opciones: OpcionPlan[]; enlace: string; unSoloUso: boolean; minutos: number; ahora?: number }): string {
  const ahora = i.ahora ?? Date.now(), e = i.e, hasta = vigenteHasta(e, ahora);
  const estado = e.estado === "prueba" ? hasta ? `en prueba hasta el ${fechaLarga(hasta)}${e.mp_estado === "authorized" ? ", con tu pago ya registrado" : ""}` : "tu prueba ya terminó"
    : e.estado === "vencido" ? "terminado"
    : e.mp_estado === "paused" ? "no pasó tu último pago"
    : e.mp_estado === "cancelled" ? `cancelado, lo tienes hasta el ${hasta ? fechaLarga(hasta) : "día de hoy"}` : "activo y pagado";
  return [
    `Tu plan: *${i.nombrePlan}* (${estado}).`, "",
    ...i.opciones.map((o) => `• ${o.nombre}: ${o.precio} al mes${o.id === e.plan ? " (el que tienes)" : ""}`), "",
    `Escoge tu plan y paga aquí${i.unSoloUso ? ` (el enlace es solo tuyo, vale ${i.minutos} min y sirve una vez)` : ""}:`, i.enlace, "",
    "Antes de pagar te dice cuándo es el primer cobro. Cancelas cuando quieras escribiendo CANCELAR MEMBRESÍA.",
  ].join("\n");
}
