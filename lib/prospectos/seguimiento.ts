import "server-only";
import { sinBajas } from "@/lib/crm/consents";
import { recordCrmActivity } from "@/lib/crm/service";
import { createServiceClient } from "@/lib/supabase/service";
import { sendWhatsAppTemplate } from "@/lib/whatsapp/client";
import { ErrorEnvioWhatsApp, codigoDeError } from "@/lib/whatsapp/entrega";
import { enviarYGuardar } from "@/lib/whatsapp/entrega-store";
import { ensureConversation, resolveConversationId } from "@/lib/whatsapp/store";
import { PLANTILLA_LLAMADA, aQuien, textoLlamada } from "./seguimiento-core";
import { leerProspecto, pasarALead } from "./store";

/** WhatsApp después de la llamada con IA (migración 0107). En consola solo códigos. */
export type Envio = { ok: true } | { ok: false; error: string };

async function mandar(numero: string, quien: string): Promise<void> {
  const conversationId = await resolveConversationId(numero);
  await ensureConversation(conversationId, numero);
  await enviarYGuardar(() => sendWhatsAppTemplate(numero, PLANTILLA_LLAMADA.name, PLANTILLA_LLAMADA.language, [quien]),
    { conversationId, numero, direccion: "saliente", contenido: textoLlamada(quien), senderType: "ai", adminActor: "automatizacion" });
}

/** En la prueba llega a tu celular, para ver cómo queda. No crea contacto. */
export async function whatsappDePrueba(telefono: string, nombre: string | null): Promise<Envio> {
  try { await mandar(telefono.slice(1), aQuien(nombre, "qué tal")); return { ok: true }; }
  catch (err) { return { ok: false, error: codigoDeError(err).error }; }
}

/** Uno por llamada. Crea el contacto antes de mandar, para que quien conteste ya sepa de qué hablaron. */
export async function whatsappTrasLlamada(llamadaId: string, porPersona = false): Promise<Envio> {
  const db = createServiceClient();
  if (!db) return { ok: false, error: "base" };
  let q = db.from("crm_prospecto_llamadas").update({ whatsapp_at: new Date().toISOString(), whatsapp_error: null }).eq("id", llamadaId).eq("interes", "si").is("whatsapp_at", null);
  if (!porPersona) q = q.eq("acepto_whatsapp", true);
  const { data, error } = await q.select("prospecto_id,telefono,nombre,resumen").maybeSingle();
  if (error || !data) return { ok: false, error: error ? "base" : "ya_enviado" };
  const l = data as { prospecto_id: string | null; telefono: string; nombre: string | null; resumen: string | null };
  // Se suelta solo cuando es seguro que no salió: un corte de red pudo haberlo mandado.
  const fallar = async (codigo: string, seguro: boolean): Promise<Envio> => {
    console.error("[prospectos] whatsapp", codigo);
    await db.from("crm_prospecto_llamadas").update({ whatsapp_error: codigo.slice(0, 40), ...(seguro ? { whatsapp_at: null } : {}) }).eq("id", llamadaId);
    return { ok: false, error: codigo };
  };
  try {
    const numero = l.telefono.slice(1), formas = [numero, `521${numero.slice(2)}`];
    const { data: no, error: errNo } = await db.from("crm_no_llamar").select("telefono").eq("telefono", l.telefono).limit(1);
    if (errNo) return fallar("base", true);
    const libres = await sinBajas(formas.map((address) => ({ channel: "whatsapp" as const, address })), db);
    if (no.length || libres.length < formas.length) return fallar("baja", true);
    const p = l.prospecto_id ? await leerProspecto(l.prospecto_id) : null;
    if (!p) return fallar("sin_empresa", true);
    const lead = await pasarALead(p.id, l.telefono, "admin");
    if (!lead.ok) return fallar("lead", true);
    const { data: antes } = await db.from("whatsapp_leads").select("nombre_contacto,resumen").eq("id", lead.leadId).maybeSingle();
    const nota = l.resumen ? `Llamada con IA: ${l.resumen}` : "";
    await db.from("whatsapp_leads").update({
      ...(l.nombre && !antes?.nombre_contacto ? { nombre_contacto: l.nombre } : {}),
      ...(nota && !antes?.resumen?.includes(nota) ? { resumen: [antes?.resumen, nota].filter(Boolean).join(". ") } : {}),
    }).eq("id", lead.leadId);
    await mandar(numero, aQuien(l.nombre, p.empresa));
    await recordCrmActivity({ contactId: lead.leadId, eventType: "whatsapp_tras_llamada", actor: "system", metadata: { llamada_id: llamadaId }, idempotencyKey: `wa-llamada:${llamadaId}` }, db).catch(() => {});
    return { ok: true };
  } catch (err) { const c = codigoDeError(err).error; return fallar(c, (err instanceof ErrorEnvioWhatsApp && !c.startsWith("http_5")) || (err instanceof Error && err.message === "whatsapp_not_configured")); }
}
