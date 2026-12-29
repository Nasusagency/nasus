import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { diaMexico } from "./core";
import { periodo, resumirAsistente, type EventoAsistente, type Recorrido } from "./asistente";

/** Lectura de la pestaña «Asistente». Solo conteos: ni números ni nombres. */
export async function leerRecorrido(dias: number): Promise<(Recorrido & { pagaron: number; dias: number; desde: string }) | null> {
  const db = createServiceClient();
  if (!db) return null;
  const p = periodo(dias, diaMexico(new Date())), desde = `${p.desde}T06:00:00Z`;
  const [ev, pruebas, pagaron] = await Promise.all([
    leerTodo<EventoAsistente>((a, b) => db.from("acquisition_events").select("event_type,session_id,landing_path,source,medium,metadata")
      .in("event_type", ["page_view", "lectura", "whatsapp_click", "asistente_paso"])
      .or("landing_path.like./asistente*,landing_path.eq./en,landing_path.eq./crm-para-whatsapp,landing_path.like./nasus-assistant*")
      .gte("created_at", desde).order("created_at").order("id").range(a, b), 100_000),
    db.from("asistente_espacios").select("id", { count: "exact", head: true }).gte("created_at", desde),
    db.from("asistente_espacios").select("id", { count: "exact", head: true }).gte("activado_at", desde),
  ]);
  if (ev.error || pruebas.error || pagaron.error) { console.error("[recorrido] lectura"); return null; }
  return { ...resumirAsistente(ev.data, pruebas.count ?? 0), pagaron: pagaron.count ?? 0, ...p };
}
