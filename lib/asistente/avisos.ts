import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { sendWhatsAppTemplate, sendWhatsAppText } from "@/lib/whatsapp/client";
import { textoAvisoPrueba } from "./core";
import { activarEspacio } from "./store";
import { cancelarSuscripcion } from "./suscripcion";

/**
 * Tareas del reloj de avisos (pg_cron → /api/internal/whatsapp/avisos) para Nasus Assistant:
 *  1. Aviso del día 4: la prueba termina en menos de 24 h. Texto si el dueño habló hace < 23 h; si no, plantilla
 *     `ASISTENTE_AVISO_TEMPLATE` (default asistente_aviso_prueba, es_MX; {{1}} negocio, {{2}} mensaje).
 *  2. Prueba con tarjeta autorizada que terminó → espacio activo.
 *  3. Registro web con tarjeta que nunca empezó (72 h) → se cancela la suscripción para no cobrar sin servicio.
 * Sin PII en consola: solo códigos.
 */
const HORA = 3_600_000;

export async function procesarAsistente(): Promise<{ avisos: number; activados: number; cancelados: number }> {
  const db = createServiceClient();
  const out = { avisos: 0, activados: 0, cancelados: 0 };
  if (!db) return out;
  const ahora = Date.now();

  const { data: pruebas } = await db.from("asistente_espacios")
    .select("id,nombre,mp_estado,prueba_vence_at,aviso_dia4_at")
    .eq("estado", "prueba").is("aviso_dia4_at", null).lte("prueba_vence_at", new Date(ahora + 24 * HORA).toISOString()).limit(25);
  for (const e of (pruebas ?? []) as Array<{ id: string; nombre: string; mp_estado: string | null; prueba_vence_at: string }>) {
    // Se marca primero: un fallo no debe repetir el aviso cada minuto.
    await db.from("asistente_espacios").update({ aviso_dia4_at: new Date().toISOString() }).eq("id", e.id);
    if (new Date(e.prueba_vence_at).getTime() <= ahora) continue;
    const { data: dueno } = await db.from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", e.id).eq("rol", "dueno").maybeSingle();
    if (!dueno) continue;
    const d = dueno as { numero: string; contexto_at: string | null };
    const texto = textoAvisoPrueba(e.nombre, e.mp_estado === "authorized", process.env.ASISTENTE_ENLACE_PAGO?.trim() || undefined);
    try {
      const ventanaAbierta = d.contexto_at && ahora - new Date(d.contexto_at).getTime() < 23 * HORA;
      if (ventanaAbierta) await sendWhatsAppText(d.numero, texto);
      else await sendWhatsAppTemplate(d.numero, process.env.ASISTENTE_AVISO_TEMPLATE || "asistente_aviso_prueba", "es_MX", [e.nombre.slice(0, 60), texto.replace(/\s+/g, " ").slice(0, 600)]);
      out.avisos++;
    } catch (err) {
      console.error("[asistente/avisos] aviso", err instanceof Error ? err.message : "error");
    }
  }

  const { data: porActivar } = await db.from("asistente_espacios").select("id").eq("estado", "prueba").eq("mp_estado", "authorized").lte("prueba_vence_at", new Date(ahora).toISOString()).limit(50);
  for (const e of (porActivar ?? []) as Array<{ id: string }>) { await activarEspacio(e.id, null).then(() => { out.activados++; }).catch(() => {}); }

  const { data: sinEmpezar } = await db.from("asistente_altas").select("numero,mp_preapproval_id").not("mp_preapproval_id", "is", null).lt("updated_at", new Date(ahora - 72 * HORA).toISOString()).limit(25);
  for (const a of (sinEmpezar ?? []) as Array<{ numero: string; mp_preapproval_id: string }>) {
    const ok = await cancelarSuscripcion(a.mp_preapproval_id).catch(() => false);
    if (ok) { await db.from("asistente_altas").delete().eq("numero", a.numero); out.cancelados++; }
  }
  return out;
}
