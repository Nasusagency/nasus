import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { AGENTES_USUARIO, rolIA } from "@/lib/guia/classify";
import { INDEXADORES, separarPruebas, ventana, type Prueba } from "@/lib/guia/pruebas";
import { listarPruebas, pruebasDesde } from "@/lib/guia/pruebas-store";

export type GuiaVisita = {
  ts: string; ruta: string; estado: number; origen: string; consulta?: string | null; tipo_visitante: string;
  agente: string | null; referencia: string | null; referer_host: string | null; ip_hash: string | null;
};

type Count = { key: string; total: number; ia: number; agentes: string[]; ultima: string };

function countBy(rows: GuiaVisita[], keyOf: (r: GuiaVisita) => string | null): Count[] {
  const map = new Map<string, Count & { set: Set<string> }>();
  for (const r of rows) {
    const key = keyOf(r);
    if (!key) continue;
    const c = map.get(key) ?? { key, total: 0, ia: 0, agentes: [], ultima: r.ts, set: new Set<string>() };
    c.total++;
    if (r.tipo_visitante === "agente_ia") c.ia++;
    if (r.agente) c.set.add(r.agente);
    if (r.ts > c.ultima) c.ultima = r.ts;
    map.set(key, c);
  }
  return [...map.values()]
    .map(({ set, ...c }) => ({ ...c, agentes: [...set].slice(0, 6) }))
    .sort((a, b) => b.total - a.total);
}

export async function getGuiaDashboard({ days, tipo }: { days: number; tipo?: string }) {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const from = new Date(Date.now() - Math.max(1, Math.min(days, 365)) * 86400000).toISOString();
  const [{ data, error }, pruebas] = await Promise.all([leerTodo<GuiaVisita>((desde, hasta) => {
    let query = supabase.from("laberinto_visitas")
      .select("ts,ruta,estado,origen,tipo_visitante,agente,referencia,referer_host,ip_hash,consulta")
      .gte("ts", from).neq("origen", "indice").order("ts", { ascending: false }).order("id", { ascending: false });
    if (tipo === "agente_usuario") query = query.in("agente", [...AGENTES_USUARIO]);
    else if (tipo === "rastreador_ia") query = query.eq("tipo_visitante", "agente_ia").not("agente", "in", `(${AGENTES_USUARIO.join(",")})`);
    else if (tipo) query = query.eq("tipo_visitante", tipo);
    return query.range(desde, hasta);
  }, 100_000), pruebasDesde(from)]);
  if (error) return { error: true as const };
  // Las visitas dentro de una prueba controlada no son orgánicas: se cuentan aparte.
  const { organicas: rows, dePrueba } = separarPruebas((data ?? []) as GuiaVisita[], pruebas);
  const guia = rows.filter((r) => r.origen === "guia");
  return {
    error: false as const,
    total: rows.length,
    excluidasPorPrueba: dePrueba.length,
    visitantes: new Set(rows.map((r) => r.ip_hash).filter(Boolean)).size,
    porTipo: countBy(rows, (r) => r.tipo_visitante),
    roles: {
      agentesUsuario: rows.filter((r) => rolIA(r.tipo_visitante, r.agente) === "agente_usuario").length,
      rastreadoresIa: rows.filter((r) => rolIA(r.tipo_visitante, r.agente) === "rastreador_ia").length,
      n404Ia: rows.filter((r) => r.estado === 404 && rolIA(r.tipo_visitante, r.agente) !== null).length,
    },
    agentes: countBy(rows, (r) => r.agente),
    ramas: countBy(guia.filter((r) => r.estado === 200), (r) => r.ruta),
    noExisten: countBy(rows.filter((r) => r.estado === 404), (r) => r.ruta),
    archivos: countBy(rows.filter((r) => r.origen === "archivo"), (r) => r.ruta),
    caminos: countBy(guia.filter((r) => r.referencia), (r) => `${r.referencia} → ${r.ruta}`),
    busquedas: countBy(rows.filter((r) => r.origen === "busqueda" && r.consulta), (r) => r.consulta ?? null),
    referers: countBy(rows.filter((r) => r.referer_host && !r.referer_host.endsWith("nasus.mx")), (r) => r.referer_host),
    recientes: rows.slice(0, 60),
  };
}

export type BitacoraRow = { id: number; fecha: string; tipo: string; resumen: string; detalle: unknown; creado_en: string };

/** Entradas de la bitácora (laberinto_bitacora), de la más reciente a la más antigua. */
export async function getBitacora(limit = 60): Promise<BitacoraRow[] | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("laberinto_bitacora")
    .select("id,fecha,tipo,resumen,detalle,creado_en").order("id", { ascending: false }).limit(limit);
  if (error) return null;
  return (data ?? []) as BitacoraRow[];
}

export type VisitaDePrueba = { ts: string; ruta: string; estado: number; tipo_visitante: string; agente: string | null; referencia: string | null; consulta: string | null };

export type LecturaIndice = { ts: string; ruta: string; agente: string | null };

/**
 * Pruebas controladas recientes con las visitas (no navegadores) que cayeron en su ventana y
 * las últimas lecturas del robot que arma el índice de ese asistente antes de empezar: si
 * respondió sin visitar, eso es lo más nuevo que pudo saber del sitio.
 */
export async function getPruebas(): Promise<{ prueba: Prueba; visitas: VisitaDePrueba[]; indice: LecturaIndice[] }[] | null> {
  const pruebas = await listarPruebas(30);
  if (!pruebas) return null;
  if (!pruebas.length) return [];
  const supabase = createServiceClient();
  if (!supabase) return null;
  const ahora = Date.now();
  const desde = new Date(Math.min(...pruebas.map((p) => ventana(p, ahora)[0]))).toISOString();
  const { data } = await leerTodo<VisitaDePrueba>((a, b) => supabase.from("laberinto_visitas")
    .select("ts,ruta,estado,tipo_visitante,agente,referencia,consulta").gte("ts", desde).neq("tipo_visitante", "navegador")
    .order("ts").order("id").range(a, b), 20_000);
  const { dePrueba } = separarPruebas((data ?? []) as VisitaDePrueba[], pruebas, ahora);
  const indices = await Promise.all(pruebas.map(async (p) => {
    const robots = INDEXADORES[p.asistente] ?? [];
    if (!robots.length) return [];
    const { data: lecturas } = await supabase.from("laberinto_visitas").select("ts,ruta,agente")
      .in("agente", robots).eq("estado", 200).lt("ts", p.inicio).order("ts", { ascending: false }).limit(5);
    return (lecturas ?? []) as LecturaIndice[];
  }));
  return pruebas.map((prueba, i) => ({ prueba, visitas: dePrueba.filter((v) => v.prueba === prueba.id), indice: indices[i] }));
}
