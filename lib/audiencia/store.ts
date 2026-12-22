import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { rolIA } from "@/lib/guia/classify";
import { diaMexico, resumirAudiencia, type Audiencia, type Evento } from "./core";

/** Lectura de la pantalla Audiencia. Solo conteos: ni números ni nombres. */
export type Panel = Audiencia & {
  /** Primer día con la medición de personas (null: todavía no llega ninguna). */
  desde: string | null;
  altas: number; prospectos: number;
  robots: { pedidos: number; rastreadores: number; buscadores: number };
};

const eventosDe = (db: NonNullable<ReturnType<typeof createServiceClient>>, desde: string) =>
  leerTodo<Evento>((a, b) => db.from("acquisition_events").select("event_type,session_id,landing_path,created_at,metadata").in("event_type", ["page_view", "lectura", "noticiero_click", "whatsapp_click"]).gte("created_at", desde).order("id").range(a, b), 100_000);

export async function leerAudiencia(dias: number): Promise<Panel | null> {
  const db = createServiceClient();
  if (!db) return null;
  const ahora = Date.now(), lista = Array.from({ length: dias }, (_, i) => diaMexico(new Date(ahora - (dias - 1 - i) * 86_400_000)));
  // Días completos de México (UTC-6), para que la gráfica y el total cuadren.
  const desde = `${lista[0]}T06:00:00Z`;
  const [ev, primera, altas, leads, robots] = await Promise.all([
    eventosDe(db, desde),
    db.from("acquisition_events").select("created_at").eq("event_type", "lectura").order("created_at").limit(1).maybeSingle(),
    db.from("noticiero_suscriptores").select("id", { count: "exact", head: true }).gte("alta_at", desde),
    db.from("whatsapp_leads").select("id", { count: "exact", head: true }).is("archived_at", null).gte("created_at", desde),
    leerTodo<{ tipo_visitante: string; agente: string | null }>((a, b) => db.from("laberinto_visitas").select("tipo_visitante,agente").in("tipo_visitante", ["agente_ia", "buscador"]).gte("ts", desde).order("id").range(a, b), 100_000),
  ]);
  if (ev.error || primera.error || altas.error || leads.error || robots.error) return null;
  const r = { pedidos: 0, rastreadores: 0, buscadores: 0 };
  for (const x of robots.data) { const rol = rolIA(x.tipo_visitante, x.agente); r[rol === "agente_usuario" ? "pedidos" : rol === "rastreador_ia" ? "rastreadores" : "buscadores"]++; }
  return { ...resumirAudiencia(ev.data, lista), desde: primera.data ? diaMexico(primera.data.created_at) : null, altas: altas.count ?? 0, prospectos: leads.count ?? 0, robots: r };
}
