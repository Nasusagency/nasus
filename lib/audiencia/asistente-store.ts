import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { diaMexico } from "./core";
import { porVisita, resumirAsistente, SE_MIDE_DESDE, type EventoAsistente, type Recorrido } from "./asistente";
import { INICIO, type Fila, type Periodo } from "./periodo";

export const COLUMNAS_RECORRIDO = ["Abrió", "Se quedó", "Simuló", "WhatsApp", "Prueba"];
/**
 * Lectura de la pestaña «Asistente». Solo conteos: ni números ni nombres. Siempre lee todo el historial y de ahí
 * saca el periodo, para que un día valga lo mismo en la tabla y en los filtros.
 */
export async function leerRecorrido(p: Periodo): Promise<(Recorrido & { pagaron: number; historial: Fila[] }) | null> {
  const db = createServiceClient();
  if (!db) return null;
  const [ev, espacios] = await Promise.all([
    leerTodo<EventoAsistente & { created_at: string }>((a, b) => db.from("acquisition_events").select("event_type,session_id,landing_path,source,medium,metadata,created_at")
      .in("event_type", ["page_view", "lectura", "whatsapp_click", "asistente_paso"])
      .or("landing_path.like./asistente*,landing_path.eq./en,landing_path.eq./crm-para-whatsapp,landing_path.like./nasus-assistant*")
      .gte("created_at", `${INICIO}T06:00:00Z`).order("created_at").order("id").range(a, b), 500_000),
    leerTodo<{ created_at: string; activado_at: string | null }>((a, b) => db.from("asistente_espacios").select("created_at,activado_at").order("created_at").order("id").range(a, b)),
  ]);
  if (ev.error || espacios.error) { console.error("[recorrido] lectura"); return null; }
  const dias = porVisita(ev.data, diaMexico), pruebas = new Map<string, number>();
  for (const e of espacios.data) { const d = diaMexico(e.created_at); pruebas.set(d, (pruebas.get(d) ?? 0) + 1); }
  const dentro = (d: string) => d >= p.desde && d <= p.hasta;
  const historial = [...new Set([...dias.keys(), ...pruebas.keys()])].map((dia): Fila => {
    const n = Object.fromEntries(resumirAsistente(dias.get(dia) ?? [], pruebas.get(dia) ?? 0).pasos.map((x) => [x.id, x.n])), mide = dia >= SE_MIDE_DESDE;
    return { dia, valores: [n.abrio, mide ? n.real : null, mide ? n.resultado : null, n.whatsapp, n.prueba] };
  });
  return {
    ...resumirAsistente([...dias].filter(([d]) => dentro(d)).flatMap(([, l]) => l), [...pruebas].reduce((s, [d, n]) => s + (dentro(d) ? n : 0), 0)),
    pagaron: espacios.data.filter((e) => e.activado_at && dentro(diaMexico(e.activado_at))).length, historial,
  };
}
