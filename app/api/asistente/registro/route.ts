import { NextResponse, type NextRequest } from "next/server";
import { canonicoNumero } from "@/lib/asistente/core";
import * as store from "@/lib/asistente/store";
import { crearSuscripcion, tarjetaDisponible } from "@/lib/asistente/suscripcion";
import { sanearAtribucion } from "@/lib/asistente/atribucion";
import { sincronizarLead } from "@/lib/asistente/crm";
import { recordConsents } from "@/lib/crm/consents";
import { esPlanId } from "@/lib/asistente/planes";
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
  let cuerpo: { numero?: unknown; acepto?: unknown; correo?: unknown; atribucion?: unknown; negocio?: unknown; sitio?: unknown; marketing?: unknown; plan?: unknown };
  try { cuerpo = await req.json(); } catch { return NextResponse.json({ error: "cuerpo_invalido" }, { status: 400 }); }
  if (cuerpo.acepto !== true) return NextResponse.json({ error: "falta_aceptar" }, { status: 400 });
  const numero = typeof cuerpo.numero === "string" ? canonicoNumero(cuerpo.numero.slice(0, 30)) : "";
  if (!numero) return NextResponse.json({ error: "numero_invalido" }, { status: 400 });
  const negocio = typeof cuerpo.negocio === "string" ? cuerpo.negocio.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  if (negocio.length < 2) return NextResponse.json({ error: "negocio_invalido" }, { status: 400 });
  const sitioRaw = typeof cuerpo.sitio === "string" ? cuerpo.sitio.trim().slice(0, 200) : "";
  const sitio = /^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}(\/\S*)?$/i.test(sitioRaw) ? sitioRaw : "";
  const plan = esPlanId(cuerpo.plan) ? cuerpo.plan : "basica";
  // Solo la Básica se autoatiende con tarjeta; Pro y Pro Max se configuran con el equipo.
  const conTarjeta = plan === "basica" && tarjetaDisponible();
  const correo = typeof cuerpo.correo === "string" ? cuerpo.correo.trim().slice(0, 120) : "";
  if (conTarjeta && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) return NextResponse.json({ error: "correo_invalido" }, { status: 400 });
  if (!permitir(ip)) return NextResponse.json({ error: "limite" }, { status: 429 });
  try {
    if (await store.getMiembro(numero)) return NextResponse.json({ ok: true, yaRegistrado: true, pago: null });
    const atribucion = sanearAtribucion(cuerpo.atribucion);
    await store.iniciarAlta(numero, "web", atribucion);
    await store.guardarPlanAlta(numero, plan);
    await store.avanzarAlta(numero, negocio, ""); // el negocio ya se dijo en la web: en WhatsApp solo falta qué quiere registrar
    const leadId = await sincronizarLead({ numero, ciclo: "registrado", origen: "assistant_web", empresa: negocio, sitioWeb: sitio || null, atribucion, plan, interes: plan === "basica" ? null : plan });
    if (plan !== "basica" && leadId) {
      const sitioUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx";
      await avisarAdmin(`Interés en Nasus Assistant ${plan === "pro" ? "Pro" : "Pro Max"}: ${negocio} (+${numero}). Contáctalo durante su prueba.`, { motivo: `Assistant ${plan === "pro" ? "Pro" : "Pro Max"}`, contacto: `${negocio} +${numero}`, enlace: `${sitioUrl}/admin/leads/${leadId}` }).catch(() => {});
    }
    if (cuerpo.marketing === true && leadId) await recordConsents({ contactId: leadId, grants: [{ channel: "whatsapp", address: numero }], source: "web_form", campaign: atribucion?.campaign ?? null });
    let pago: string | null = process.env.ASISTENTE_ENLACE_PAGO?.trim() || null;
    if (conTarjeta) pago = await crearSuscripcion(numero, correo).catch((e) => { console.error("[asistente/registro:pago]", e instanceof Error ? e.message : "error"); return null; });
    return NextResponse.json({ ok: true, yaRegistrado: false, pago, tarjeta: conTarjeta && !!pago, plan });
  } catch (err) {
    console.error("[asistente/registro]", err instanceof Error ? err.message : "error");
    return NextResponse.json({ error: "fallo" }, { status: 502 });
  }
}
