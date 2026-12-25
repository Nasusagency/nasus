import { NextResponse } from "next/server";
import { sanearAtribucion } from "@/lib/asistente/atribucion";
import { canonicoNumero } from "@/lib/asistente/core";
import { sincronizarLead } from "@/lib/asistente/crm";
import { textoWhatsappPerfil } from "@/lib/asistente/perfil";
import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, precioBasicaHoy } from "@/lib/asistente/planes";
import { precioMensual } from "@/lib/asistente/suscripcion";
import { CONSENT_ESTUDIO } from "@/lib/crm/consent-text";
import { recordConsents, sinBajas } from "@/lib/crm/consents";
import { EMAIL_RE } from "@/lib/email/core";
import { enviarCorreoCrm } from "@/lib/email/send";
import { ipDe, permitirUso } from "@/lib/seguridad/limites";
import { nombreSeguro, textoEstudio } from "@/lib/simulador/correo";
import { mismoOrigen } from "@/lib/simulador/flujo";
import { simulacionPublica } from "@/lib/simulador/store";

export const runtime = "nodejs";
export const maxDuration = 25;

const DIA = 86_400_000;
const no = (mensaje: string, status: number) => NextResponse.json({ mensaje }, { status });

/**
 * «Mándame el estudio completo»: guarda a la persona como lead, sus permisos y le manda el
 * correo. No le escribe por WhatsApp. Los topes por correo y número evitan usarlo para llenar el buzón de alguien más.
 */
export async function POST(req: Request) {
  if (!mismoOrigen(req)) return no("No disponible.", 403);
  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const codigo = typeof b?.codigo === "string" && /^[A-Z2-9]{8}$/.test(b.codigo) ? b.codigo : null;
  const numero = typeof b?.numero === "string" ? canonicoNumero(b.numero.slice(0, 30)) : "";
  const correo = typeof b?.correo === "string" ? b.correo.trim().toLowerCase().slice(0, 120) : "";
  if (b?.acepto !== true) return no("Falta aceptar el aviso de privacidad.", 400);
  if (!numero) return no("Revisa tu número de WhatsApp.", 400);
  if (!EMAIL_RE.test(correo)) return no("Revisa tu correo.", 400);
  if (!codigo) return no("Vuelve a simular tu idea y te lo mando.", 400);
  if (!(await permitirUso("simulador-correo-ip", ipDe(req.headers), 5, DIA))) return no("Ya pediste varios hoy. Intenta mañana.", 429);
  if (!(await permitirUso("simulador-correo", correo, 3, DIA)) || !(await permitirUso("simulador-correo-numero", numero, 3, DIA))) return no("Ya te mandé varios estudios hoy. Intenta mañana.", 429);
  const sim = await simulacionPublica(codigo).catch(() => null);
  if (!sim) return no("Ese estudio ya no está. Vuelve a simular tu idea.", 404);

  const r = sim.resultado, atribucion = sanearAtribucion(b.atribucion);
  const lead = await sincronizarLead({
    numero, ciclo: "registrado", origen: "assistant_web", atribucion, correo,
    simulacion: { codigo, negocio: r.perfil?.negocio ?? r.nombre, producto: r.nombre, precio: sim.entrada.a.precio, etapa: r.etapa ?? null, plan_sugerido: r.plan?.id ?? null, compran: r.conteos.compra ?? 0, de: r.conteos.total, ...(r.accion === "informes" ? { informes: true } : {}) },
  });
  // Mandarlo es aceptar (CONSENT_ESTUDIO, a la vista junto al botón). Quien ya se dio de baja sigue de baja.
  if (lead && b.novedades === true) {
    const permisos = await sinBajas([{ channel: "email", address: correo }, { channel: "whatsapp", address: numero }]);
    await recordConsents({ contactId: lead, grants: permisos, source: "web_form", campaign: atribucion?.campaign ?? null, texto: CONSENT_ESTUDIO });
  }

  const plan = r.plan?.id ?? "basica", sitio = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  const precio = { basica: precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT), pro: PRECIO_PRO, promax: PRECIO_PROMAX }[plan];
  const envio = await enviarCorreoCrm({
    plantillaSlug: "simulador_resultados", correo, contactId: lead, vars: { empresa: nombreSeguro(r) },
    idempotencyKey: `simulador:${codigo}:${numero}`,
    bloque: textoEstudio(sim.entrada.a, r, precio, `${sitio}/asistente/simulador`),
    boton: { texto: "Seguir en WhatsApp", url: `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(textoWhatsappPerfil({ codigo, negocio: r.perfil?.negocio, plan }))}` },
  });
  const salio = envio.estado === "enviado" || (envio.estado === "omitido" && envio.motivo === "duplicado");
  if (!salio && "motivo" in envio) console.error("[simulador] correo", envio.motivo);
  if (!salio && !lead) return no("No se pudo mandar. Intenta otra vez en un momento.", 502);
  return NextResponse.json({ ok: true, enviado: salio });
}
