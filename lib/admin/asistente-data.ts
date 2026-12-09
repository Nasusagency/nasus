import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";

export interface FilaEspacio {
  id: string; token: string; nombre: string; sector: string | null; estado: string; plan: string; prueba_vence_at: string; created_at: string;
  registro_origen: string; cancelado_at: string | null; seguimiento_2d_at: string | null; seguimiento_15d_at: string | null; reactivado_at: string | null; mp_estado: string | null; atribucion: Record<string, string> | null;
  meta_ad_account_id: string | null; google_ads_customer_id: string | null; anuncios_sync_at: string | null; anuncios_error: string | null; slug_publico: string | null;
  dueno: string | null; miembros: number; movimientos: number; llamadasIa: number; tokens: number;
  articulos: FilaArticulo[];
  solicitudes: FilaSolicitud[];
}
export interface FilaSolicitud { espacio_id: string; servicio: string; dato: string | null; nota: string | null; updated_at: string }
export interface FilaArticulo { id: string; espacio_id: string; titulo: string | null; tema: string; estado: string; slug: string | null; publicado_at: string | null }
export interface FilaAlta { numero: string; updated_at: string; atribucion: Record<string, string> | null; tarjeta: string | null; origen: string | null }

/** Espacios de Nasus Assistant con su atribución, uso y consumo de IA (últimos 30 días). */
export async function getAsistenteAdmin(): Promise<{ espacios: FilaEspacio[]; altas: FilaAlta[] } | null> {
  const db = createServiceClient();
  if (!db) return null;
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [esp, mie, mov, uso, alt, art, sol] = await Promise.all([
    db.from("asistente_espacios").select("id,token,nombre,sector,estado,plan,prueba_vence_at,created_at,registro_origen,mp_estado,atribucion,cancelado_at,seguimiento_2d_at,seguimiento_15d_at,reactivado_at,meta_ad_account_id,google_ads_customer_id,anuncios_sync_at,anuncios_error,slug_publico").order("created_at", { ascending: false }).limit(300),
    leerTodo((a, b) => db.from("asistente_miembros").select("espacio_id,numero,rol").order("espacio_id").order("numero").range(a, b), 10_000),
    leerTodo((a, b) => db.from("asistente_movimientos").select("espacio_id").is("anulado_at", null).order("id").range(a, b), 500_000),
    leerTodo((a, b) => db.from("ai_usage_log").select("cliente,input_tokens,output_tokens").gte("ts", desde).not("cliente", "is", null).order("id").range(a, b), 200_000),
    db.from("asistente_altas").select("numero,updated_at,atribucion,mp_estado,origen").order("updated_at", { ascending: false }).limit(100),
    db.from("asistente_articulos").select("id,espacio_id,titulo,tema,estado,slug,publicado_at").in("estado", ["generando", "borrador", "publicado"]).order("created_at", { ascending: false }).limit(500),
    db.from("asistente_conexiones").select("espacio_id,servicio,dato,nota,updated_at").eq("estado", "solicitada").order("updated_at").limit(500),
  ]);
  const solicitudes = (sol.data ?? []) as FilaSolicitud[];
  const articulos = (art.data ?? []) as FilaArticulo[];
  if (esp.error) return null;
  const cuenta = <T,>(rows: T[] | null, key: (r: T) => string) => { const m = new Map<string, number>(); for (const r of rows ?? []) m.set(key(r), (m.get(key(r)) ?? 0) + 1); return m; };
  const miembros = (mie.data ?? []) as Array<{ espacio_id: string; numero: string; rol: string }>;
  const nMiembros = cuenta(miembros, (m) => m.espacio_id);
  const nMov = cuenta((mov.data ?? []) as Array<{ espacio_id: string }>, (m) => m.espacio_id);
  const usoRows = (uso.data ?? []) as Array<{ cliente: string; input_tokens: number; output_tokens: number }>;
  const nIa = cuenta(usoRows, (u) => u.cliente);
  const tokens = new Map<string, number>();
  for (const u of usoRows) tokens.set(u.cliente, (tokens.get(u.cliente) ?? 0) + (u.input_tokens ?? 0) + (u.output_tokens ?? 0));
  const espacios = ((esp.data ?? []) as Array<Omit<FilaEspacio, "dueno" | "miembros" | "movimientos" | "llamadasIa" | "tokens" | "articulos" | "solicitudes">>).map((e) => ({
    ...e,
    dueno: miembros.find((m) => m.espacio_id === e.id && m.rol === "dueno")?.numero ?? null,
    miembros: nMiembros.get(e.id) ?? 0, movimientos: nMov.get(e.id) ?? 0, llamadasIa: nIa.get(e.id) ?? 0, tokens: tokens.get(e.id) ?? 0,
    articulos: articulos.filter((a) => a.espacio_id === e.id),
    solicitudes: solicitudes.filter((x) => x.espacio_id === e.id),
  }));
  const altas = ((alt.data ?? []) as Array<{ numero: string; updated_at: string; atribucion: Record<string, string> | null; mp_estado: string | null; origen: string | null }>)
    .map((a) => ({ numero: a.numero, updated_at: a.updated_at, atribucion: a.atribucion, tarjeta: a.mp_estado, origen: a.origen }));
  return { espacios, altas };
}
