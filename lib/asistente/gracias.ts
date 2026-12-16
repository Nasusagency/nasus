import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import { textoGracias } from "./gracias-texto";
import { precioCobroPlan } from "./suscripcion";
import type { PlanId } from "./planes";

/** Gracias por suscribirte: texto por WhatsApp al dueño (solo dentro de su ventana de 23 h). Nunca lanza. */
export async function agradecerSuscripcion(espacioId: string): Promise<void> {
  try {
    const db = createServiceClient();
    if (!db) return;
    const [{ data: esp }, { data: dueno }] = await Promise.all([
      db.from("asistente_espacios").select("plan,pago_proveedor,prueba_vence_at,estado").eq("id", espacioId).maybeSingle(),
      db.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").maybeSingle(),
    ]);
    const e = esp as { plan: PlanId; pago_proveedor: "mercadopago" | "paypal" | "stripe" | null; prueba_vence_at: string | null; estado: string } | null;
    const d = dueno as { numero: string; contexto_at: string | null } | null;
    if (!e || !d?.numero || !d.contexto_at || Date.now() - Date.parse(d.contexto_at) >= 23 * 3_600_000) return;
    await sendWhatsAppText(d.numero, textoGracias({ plan: e.plan, proveedor: e.pago_proveedor, precio: precioCobroPlan(e.plan), pruebaVenceAt: e.estado === "prueba" ? e.prueba_vence_at : null }));
  } catch {
    console.error("[asistente/gracias] fallo");
  }
}
