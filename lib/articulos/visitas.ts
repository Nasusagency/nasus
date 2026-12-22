import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { rolIA } from "@/lib/guia/classify";
import { fuenteDe } from "@/lib/audiencia/core";

/** Visitas a los artículos (tabla articulo_visitas, migración 0048), resumidas por artículo. Sin PII. */

export type FilaVisita = { slug: string; tipo_visitante: string; agente: string | null; referer_host: string | null; ip_hash: string | null };

export type ResumenArticulo = {
  personas: number;
  /** Personas distintas (por HMAC de IP + día: una persona que vuelve otro día cuenta otra vez). */
  personasUnicas: number;
  agentesUsuario: number;
  rastreadoresIa: number;
  buscadores: number;
  otros: number;
  /** De dónde llegan las personas, de más a menos. */
  fuentes: Array<[string, number]>;
};

export const DIAS_VISITAS = 30;

export function resumirVisitas(filas: FilaVisita[]): Map<string, ResumenArticulo> {
  const out = new Map<string, ResumenArticulo & { _ips: Set<string>; _fuentes: Map<string, number> }>();
  for (const f of filas) {
    let r = out.get(f.slug);
    if (!r) { r = { personas: 0, personasUnicas: 0, agentesUsuario: 0, rastreadoresIa: 0, buscadores: 0, otros: 0, fuentes: [], _ips: new Set(), _fuentes: new Map() }; out.set(f.slug, r); }
    if (f.tipo_visitante === "navegador") {
      r.personas++;
      if (f.ip_hash) r._ips.add(f.ip_hash);
      const fuente = fuenteDe(f.referer_host);
      r._fuentes.set(fuente, (r._fuentes.get(fuente) ?? 0) + 1);
    } else if (f.tipo_visitante === "buscador") r.buscadores++;
    else {
      const rol = rolIA(f.tipo_visitante, f.agente);
      if (rol === "agente_usuario") r.agentesUsuario++;
      else if (rol === "rastreador_ia") r.rastreadoresIa++;
      else r.otros++;
    }
  }
  const final = new Map<string, ResumenArticulo>();
  for (const [slug, r] of out) {
    final.set(slug, {
      personas: r.personas, personasUnicas: r._ips.size || r.personas, agentesUsuario: r.agentesUsuario, rastreadoresIa: r.rastreadoresIa, buscadores: r.buscadores, otros: r.otros,
      fuentes: [...r._fuentes].sort((a, b) => b[1] - a[1]),
    });
  }
  return final;
}

/** Resumen de los últimos DIAS_VISITAS días; null si no hay Supabase o falla la lectura (la página se ve igual). */
export async function visitasArticulos(): Promise<Map<string, ResumenArticulo> | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const desde = new Date(Date.now() - DIAS_VISITAS * 86_400_000).toISOString();
  const { data, error } = await leerTodo<FilaVisita>((a, b) => supabase.from("articulo_visitas").select("slug,tipo_visitante,agente,referer_host,ip_hash").gte("ts", desde).order("id").range(a, b), 200_000);
  if (error) return null;
  return resumirVisitas((data ?? []) as FilaVisita[]);
}
