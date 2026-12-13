import { NextResponse, after, type NextRequest } from "next/server";
import { enviarEventoTikTok, sanearDatosTikTok } from "@/lib/tiktok/events-api";
import { canonicoNumero } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { cancelarSuscripcion, crearSuscripcion, esProveedor, metodosPago } from "@/lib/asistente/suscripcion";
import { sanearAtribucion } from "@/lib/asistente/atribucion";
import { sincronizarLead } from "@/lib/asistente/crm";
import { recordConsents } from "@/lib/crm/consents";
import { esPlanId } from "@/lib/asistente/planes";
import { enlaceWhatsappAlta, esGiroAlta } from "@/lib/asistente/giro";
import { bloqueBienvenidaPlan } from "@/lib/asistente/correo-bienvenida";
import { enviarCorreoCrm } from "@/lib/email/send";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";

export const maxDuration = 15;

/**
 * Registro desde /asistente: deja el número pre-registrado con el aviso de privacidad aceptado.
 * No envía nada: la persona abre WhatsApp con el texto prellenado y el alta continúa ahí.
 * Apagado junto con la demo (ASISTENTE_DEMO_WEB). No guarda el número en consola.
 */
const POR_IP_HORA = 6;
const ips = new Map<string, { n: number; hasta: number }>();
function permitir(ip: string): boolean {
  const ahora = Date.now();
  const e = ips.get(ip);
  if (!e || ahora >= e.hasta) ips.set(ip, { n: 1, hasta: ahora + 3_600_000 });
  else if (e.n >= POR_IP_HORA) return false;
  else e.n++;
  if (ips.size > 5000) for (const [k, v] of ips) if (ahora >= v.hasta) ips.delete(k);
  return true;
}

export async function POST(req: NextRequest) {
  if (process.env.ASISTENTE_DEMO_WEB !== "true") return NextResponse.json({ error: "apagado" }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "desconocida";
  let cuerpo: { numero?: unknown; acepto?: unknown; correo?: unknown; atribucion?: unknown; negocio?: unknown; sitio?: unknown; marketing?: unknown; plan?: unknown; giro?: unknown; tt?: unknown; proveedor?: unknown };
  try { cuerpo = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  if (cuerpo.acepto !== true) return NextResponse.json({ error: "falta_aceptar" }, { status: 400 });
  const numero = typeof cuerpo.numero === "string" ? canonicoNumero(cuerpo.numero.slice(0, 30)) : "";
  if (!numero) return NextResponse.json({ error: "numero_invalido" }, { status: 400 });
  const negocio = typeof cuerpo.negocio === "string" ? cuerpo.negocio.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  // El negocio es opcional: si no lo dio, el asistente se lo pregunta en WhatsApp.
  const sitioRaw = typeof cuerpo.sitio === "string" ? cuerpo.sitio.trim().slice(0, 200) : "";
  const sitio = /^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}(\/\S*)?$/i.test(sitioRaw) ? sitioRaw : "";
  const plan = esPlanId(cuerpo.plan) ? cuerpo.plan : "basica";
  // Cada plan se puede pagar en línea con lo que esté configurado (Mercado Pago y/o PayPal); Pro y Pro Max además
  // los configura el equipo contigo durante la prueba.
  const metodos = metodosPago(plan);
  const proveedor = esProveedor(cuerpo.proveedor) && metodos.includes(cuerpo.proveedor) ? cuerpo.proveedor : metodos[0];
  const conTarjeta = metodos.length > 0;
  const correo = typeof cuerpo.correo === "string" ? cuerpo.correo.trim().slice(0, 120) : "";
  const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo);
  if (conTarjeta && proveedor === "mercadopago" && !correoOk) return NextResponse.json({ error: "correo_invalido" }, { status: 400 });
  const giro = esGiroAlta(cuerpo.giro) ? cuerpo.giro : null;
  if (!permitir(ip)) return NextResponse.json({ error: "limite" }, { status: 429 });
  try {
    const miembro = await store.getMiembro(numero);
    if (miembro) {
      // Ese número ya tiene espacio: se le dice en qué estado está (y, si sigue en prueba sin tarjeta, se le ofrece registrarla).
      const esp = await store.getEspacio(miembro.espacio_id);
      const conTarjetaMp = esp.mp_estado === "authorized";
      const hasta = new Date(esp.prueba_vence_at).toLocaleDateString("es-MX", { day: "numeric", month: "long", timeZone: "America/Mexico_City" });
      let pago: string | null = null;
      // Se usa el plan del ESPACIO (no el del cuerpo: la ruta es pública y bastaría el número para cambiarlo).
      const metodosEsp = metodosPago(esp.plan);
      const provEsp = esProveedor(cuerpo.proveedor) && metodosEsp.includes(cuerpo.proveedor) ? cuerpo.proveedor : metodosEsp[0];
      if (esp.estado === "prueba" && !conTarjetaMp && metodosEsp.length > 0 && (provEsp !== "mercadopago" || correoOk)) {
        if (esp.mp_preapproval_id && esp.mp_estado === "pending") await cancelarSuscripcion(esp.mp_preapproval_id, esp.pago_proveedor).catch(() => false);
        pago = await crearSuscripcion(numero, correo, esp.id, { plan: esp.plan, proveedor: provEsp }).catch((e) => { console.error("[asistente/registro:pago]", e instanceof Error ? e.message : "error"); return null; });
      }
      const aviso = esp.estado === "activo" ? "Ese número ya tiene Nasus Assistant activo. Escríbele al asistente y seguimos."
        : esp.estado === "vencido" ? "La prueba de ese número ya terminó. Mira los planes y escríbenos para reactivarla."
        : conTarjetaMp ? `Ese número ya está en prueba (hasta el ${hasta}) y con tarjeta registrada. Escríbele al asistente y seguimos.`
        : pago ? `Ese número ya está en prueba (hasta el ${hasta}), pero sin tarjeta. Regístrala para no perder el acceso: hoy no se cobra nada.`
        : `Ese número ya está en prueba hasta el ${hasta}. Escríbele al asistente y seguimos.`;
      return NextResponse.json({ ok: true, yaRegistrado: true, pago, tarjeta: !!pago, plan: esp.plan, aviso });
    }
    const atribucion = sanearAtribucion(cuerpo.atribucion);
    // El correo se guarda solo para avisarle una vez si no escribe por WhatsApp; se borra al escribir o al enviarlo.
    await store.iniciarAlta(numero, "web", atribucion, { giro, correo: correoOk ? correo.toLowerCase() : null });
    await store.guardarPlanAlta(numero, plan);
    if (negocio.length >= 2) await store.avanzarAlta(numero, negocio, ""); // ya lo dijo en la web: en WhatsApp solo falta qué quiere registrar
    const leadId = await sincronizarLead({ numero, ciclo: "registrado", origen: "assistant_web", empresa: negocio || null, sitioWeb: sitio || null, atribucion, plan, interes: plan === "basica" ? null : plan });
    if (plan !== "basica" && leadId) {
      const sitioUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx";
      await avisarAdmin(`Interés en Nasus Assistant ${plan === "pro" ? "Pro" : "Pro Max"}: ${negocio || "sin nombre de negocio"} (+${numero}). Contáctalo durante su prueba.`, { motivo: `Assistant ${plan === "pro" ? "Pro" : "Pro Max"}`, contacto: `${negocio || "Sin nombre"} +${numero}`, enlace: `${sitioUrl}/admin/leads/${leadId}` }).catch(() => {});
    }
    if (cuerpo.marketing === true && leadId) await recordConsents({ contactId: leadId, grants: [{ channel: "whatsapp", address: numero }], source: "web_form", campaign: atribucion?.campaign ?? null });
    let pago: string | null = process.env.ASISTENTE_ENLACE_PAGO?.trim() || null;
    if (conTarjeta) pago = await crearSuscripcion(numero, correo, undefined, { plan, proveedor }).catch((e) => { console.error("[asistente/registro:pago]", e instanceof Error ? e.message : "error"); return null; });
    // Correo de bienvenida con lo que puede hacer en su plan y el botón a WhatsApp (una vez por número).
    if (correoOk) {
      const tarjeta = conTarjeta && !!pago;
      after(async () => {
        const r = await enviarCorreoCrm({
          plantillaSlug: "asistente_bienvenida", correo, contactId: leadId, vars: { empresa: negocio || null },
          idempotencyKey: `asistente_bienvenida:${numero}`,
          bloque: bloqueBienvenidaPlan(plan, giro, tarjeta),
          boton: { texto: "Abrir WhatsApp", url: enlaceWhatsappAlta(giro) },
        }).catch(() => null);
        if (r && r.estado !== "enviado" && r.motivo !== "plantilla_inactiva" && r.motivo !== "duplicado") console.error("[asistente/registro:correo]", r.motivo);
      });
    }
    // Si Mercado Pago rechazó crear la suscripción, no se finge que todo quedó bien.
    // Registro nuevo → «CompleteRegistration» por la Events API de TikTok (mismo event_id que el pixel).
    const tt = sanearDatosTikTok(cuerpo.tt);
    if (tt) after(() => enviarEventoTikTok({ event: "CompleteRegistration", datos: tt, url: new URL("/asistente", req.url).toString(), userAgent: req.headers.get("user-agent"), contentName: `asistente_${plan}` }));
    const aviso = conTarjeta && !pago ? "Tu número quedó registrado, pero no pudimos abrir el pago. Puedes empezar la prueba en WhatsApp (sin tarjeta, hasta 50 movimientos) o volver a intentarlo en unos minutos." : null;
    return NextResponse.json({ ok: true, yaRegistrado: false, pago, tarjeta: conTarjeta && !!pago, plan, aviso });
  } catch (err) {
    console.error("[asistente/registro]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
