import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarPlantillaAsistente, enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import { textoGracias } from "./gracias-texto";
import { precioCobroPlan } from "./suscripcion";
import type { PlanId } from "./planes";
import { textoPagoFallido } from "./membresia";

/** Gracias por suscribirte: texto por WhatsApp al dueño (solo dentro de su ventana de 23 h). Nunca lanza. */
export async function agradecerSuscripcion(espacioId: string): Promise<void> {
  try {
    const db = createServiceClient();
    if (!db) return;
    const [{ data: esp }, { data: dueno }] = await Promise.all([
      db.from("asistente_espacios").select("plan,pago_proveedor,prueba_vence_at,estado,plan_siguiente,plan_siguiente_at").eq("id", espacioId).maybeSingle(),
      db.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").maybeSingle(),
    ]);
    const e = esp as { plan: PlanId; pago_proveedor: "mercadopago" | "paypal" | "stripe" | null; prueba_vence_at: string | null; estado: string; plan_siguiente: PlanId | null; plan_siguiente_at: string | null } | null;
    const d = dueno as { numero: string; contexto_at: string | null } | null;
    if (!e || !d?.numero || !d.contexto_at || Date.now() - Date.parse(d.contexto_at) >= 23 * 3_600_000) return;
    const plan = e.plan_siguiente ?? e.plan;
    await sendWhatsAppText(d.numero, textoGracias({ plan, proveedor: e.pago_proveedor, precio: precioCobroPlan(plan), pruebaVenceAt: e.estado === "prueba" ? e.prueba_vence_at : null, cambiaEl: e.plan_siguiente ? e.plan_siguiente_at : null }));
  } catch {
    console.error("[asistente/gracias] fallo");
  }
}

/** No pasó el cobro de la membresía: aviso al dueño (texto en su ventana de 23 h; si no, plantilla de recordatorio). Nunca lanza. */
export async function avisarPagoFallido(espacioId: string): Promise<void> {
  try {
    const db = createServiceClient();
    if (!db) return;
    const [{ data: esp }, { data: dueno }] = await Promise.all([
      db.from("asistente_espacios").select("estado,acceso_hasta").eq("id", espacioId).maybeSingle(),
      db.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").order("created_at").limit(1).maybeSingle(),
    ]);
    if (!esp || !dueno?.numero) return;
    const texto = textoPagoFallido(esp.estado === "activo" ? esp.acceso_hasta as string | null : null);
    if (dueno.contexto_at && Date.now() - Date.parse(dueno.contexto_at as string) < 23 * 3_600_000) await sendWhatsAppText(dueno.numero as string, texto);
    else await enviarPlantillaAsistente(dueno.numero as string, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", [texto.slice(0, 200)]);
  } catch {
    console.error("[asistente/gracias] pago_fallido");
  }
}
