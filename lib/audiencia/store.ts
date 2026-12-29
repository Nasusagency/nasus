import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { rolIA } from "@/lib/guia/classify";
import { diaMexico, resumirAudiencia, type Audiencia, type Evento } from "./core";
import { diasDe, INICIO, limites, type Fila, type Periodo } from "./periodo";

export const COLUMNAS_AUDIENCIA = ["Personas", "Blog", "WhatsApp", "Altas", "Leads"];

/** Lectura de la pantalla Audiencia. Solo conteos: ni números ni nombres. */
export type Panel = Audiencia & {
  /** Primer día con la medición de personas (null: todavía no llega ninguna). */
  desde: string | null;
  altas: number; prospectos: number;
  /** Todo el historial, un renglón por día. */
  historial: Fila[];
  robots: { pedidos: number; rastreadores: number; buscadores: number };
};

const eventosDe = (db: NonNullable<ReturnType<typeof createServiceClient>>, tipos: string[], desde: string, antes: string) =>
  leerTodo<Evento>((a, b) => db.from("acquisition_events").select("event_type,session_id,landing_path,created_at,metadata").in("event_type", tipos).gte("created_at", desde).lt("created_at", antes).order("id").range(a, b), 500_000);

const PERSONAS = ["lectura", "noticiero_click", "whatsapp_click"];
export async function leerAudiencia(p: Periodo): Promise<Panel | null> {
  const db = createServiceClient();
  if (!db) return null;
  // Días completos de México, para que la gráfica, el total y el historial cuadren.
  const { desde, antes } = limites(p), inicio = `${INICIO}T06:00:00Z`;
  const [ev, todos, altas, leads, robots] = await Promise.all([
    eventosDe(db, ["page_view", ...PERSONAS], desde, antes),
    eventosDe(db, PERSONAS, inicio, limites({ desde: INICIO, hasta: diaMexico(new Date()) }).antes),
    leerTodo<{ alta_at: string }>((a, b) => db.from("noticiero_suscriptores").select("alta_at").gte("alta_at", inicio).order("id").range(a, b)),
    leerTodo<{ created_at: string }>((a, b) => db.from("whatsapp_leads").select("created_at").gte("created_at", inicio).order("id").range(a, b)),
    leerTodo<{ tipo_visitante: string; agente: string | null }>((a, b) => db.from("laberinto_visitas").select("tipo_visitante,agente").in("tipo_visitante", ["agente_ia", "buscador"]).gte("ts", desde).lt("ts", antes).order("id").range(a, b), 500_000),
  ]);
  if (ev.error || todos.error || altas.error || leads.error || robots.error) return null;
  const r = { pedidos: 0, rastreadores: 0, buscadores: 0 };
  for (const x of robots.data) { const rol = rolIA(x.tipo_visitante, x.agente); r[rol === "agente_usuario" ? "pedidos" : rol === "rastreador_ia" ? "rastreadores" : "buscadores"]++; }
  const contar = (l: string[]) => { const m = new Map<string, number>(); for (const f of l) { const d = diaMexico(f); m.set(d, (m.get(d) ?? 0) + 1); } return m; };
  const a = contar(altas.data.map((x) => x.alta_at)), l = contar(leads.data.map((x) => x.created_at)), porDia = new Map<string, Evento[]>();
  for (const e of todos.data) { const d = diaMexico(e.created_at), x = porDia.get(d); if (x) x.push(e); else porDia.set(d, [e]); }
  const primera = todos.data.reduce<string | null>((m, e) => (e.event_type === "lectura" && (!m || e.created_at < m) ? e.created_at : m), null), mide = primera && diaMexico(primera);
  const historial = [...new Set([...porDia.keys(), ...a.keys(), ...l.keys()])].map((dia): Fila => {
    const x = resumirAudiencia(porDia.get(dia) ?? [], []), si = !!mide && dia >= mide;
    return { dia, valores: [si ? x.personas : null, si ? x.leyeronBlog : null, x.whatsapp, a.get(dia) ?? 0, l.get(dia) ?? 0] };
  });
  const suma = (m: Map<string, number>) => [...m].reduce((s, [d, n]) => s + (d >= p.desde && d <= p.hasta ? n : 0), 0);
  // La gráfica no arrastra los meses en que todavía no se contaban personas.
  const lista = diasDe(p), conMedida = lista.filter((d) => !mide || d >= mide);
  return { ...resumirAudiencia(ev.data, conMedida.length ? conMedida : lista), desde: mide, altas: suma(a), prospectos: suma(l), historial, robots: r };
}
