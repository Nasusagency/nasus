import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { estimarCostoUsd } from "@/lib/consumo/precios";

type Fila = { ts: string; provider: string; model: string; feature: string; input_tokens: number; output_tokens: number; cache_read_tokens: number; cache_write_tokens: number; seconds: number | null };

export type Grupo = { key: string; llamadas: number; input: number; output: number; cache: number; costo: number | null; sinPrecio: boolean };
export type Dia = { dia: string; llamadas: number; tokens: number; costo: number };

const sinTiempo = (iso: string) => iso.slice(0, 10);

function agrupar(filas: Fila[], clave: (f: Fila) => string): Grupo[] {
  const mapa = new Map<string, Grupo>();
  for (const f of filas) {
    if (f.seconds !== null) continue; // voz: va aparte
    const k = clave(f);
    const g = mapa.get(k) ?? { key: k, llamadas: 0, input: 0, output: 0, cache: 0, costo: 0, sinPrecio: false };
    g.llamadas++; g.input += f.input_tokens; g.output += f.output_tokens; g.cache += f.cache_read_tokens + f.cache_write_tokens;
    const costo = estimarCostoUsd(f.model, { input: f.input_tokens, output: f.output_tokens, cacheRead: f.cache_read_tokens, cacheWrite: f.cache_write_tokens });
    if (costo === null) g.sinPrecio = true; else g.costo = (g.costo ?? 0) + costo;
    mapa.set(k, g);
  }
  return [...mapa.values()].sort((a, b) => (b.costo ?? 0) - (a.costo ?? 0) || b.input + b.output - (a.input + a.output));
}

export async function getConsumo(days: number) {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const desde = new Date(Date.now() - Math.max(1, Math.min(days, 365)) * 86400000).toISOString();
  const [uso, mensajes] = await Promise.all([
    leerTodo<Fila>((a, b) => supabase.from("ai_usage_log").select("ts,provider,model,feature,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,seconds").gte("ts", desde).order("ts", { ascending: false }).order("id", { ascending: false }).range(a, b), 200_000),
    leerTodo<{ created_at: string; direccion: string; sender_type: string | null }>((a, b) => supabase.from("whatsapp_mensajes").select("created_at,direccion,sender_type").gte("created_at", desde).order("id").range(a, b), 200_000),
  ]);
  if (uso.error) return { error: true as const };
  const filas = (uso.data ?? []) as Fila[];
  const tokens = filas.filter((f) => f.seconds === null);
  const porFuncion = agrupar(filas, (f) => f.feature);
  const porModelo = agrupar(filas, (f) => `${f.provider} · ${f.model}`);

  const dias = new Map<string, Dia>();
  for (const f of tokens) {
    const d = sinTiempo(f.ts);
    const x = dias.get(d) ?? { dia: d, llamadas: 0, tokens: 0, costo: 0 };
    x.llamadas++; x.tokens += f.input_tokens + f.output_tokens + f.cache_read_tokens + f.cache_write_tokens;
    x.costo += estimarCostoUsd(f.model, { input: f.input_tokens, output: f.output_tokens, cacheRead: f.cache_read_tokens, cacheWrite: f.cache_write_tokens }) ?? 0;
    dias.set(d, x);
  }

  // Gasto por cliente de Nasus Assistant. Consulta aparte y sin error fatal: antes de la migración 0039
  // la columna `cliente` no existe y el resto del tablero debe seguir funcionando.
  let porCliente: Grupo[] = [];
  const delCliente = await leerTodo<{ model: string; input_tokens: number; output_tokens: number; cache_read_tokens: number; cache_write_tokens: number; cliente: string }>((a, b) => supabase.from("ai_usage_log").select("model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens,cliente").gte("ts", desde).not("cliente", "is", null).order("id").range(a, b), 200_000);
  if (!delCliente.error && delCliente.data?.length) {
    const rows = delCliente.data as Array<{ model: string; input_tokens: number; output_tokens: number; cache_read_tokens: number; cache_write_tokens: number; cliente: string }>;
    const ids = [...new Set(rows.map((r) => r.cliente))];
    const nombres = await supabase.from("asistente_espacios").select("id,nombre").in("id", ids);
    const nombre = new Map(((nombres.data ?? []) as Array<{ id: string; nombre: string }>).map((e) => [e.id, e.nombre]));
    porCliente = agrupar(rows.map((r) => ({ ts: "", provider: "anthropic", feature: "", seconds: null, ...r })), (f) => nombre.get((f as unknown as { cliente: string }).cliente) ?? (f as unknown as { cliente: string }).cliente.slice(0, 8));
  }

  const voz = filas.filter((f) => f.seconds !== null);
  const wa = (mensajes.data ?? []) as Array<{ created_at: string; direccion: string; sender_type: string | null }>;
  const waDias = new Map<string, { dia: string; entrantes: number; salientesIa: number; salientesHumano: number }>();
  for (const m of wa) {
    const d = sinTiempo(m.created_at);
    const x = waDias.get(d) ?? { dia: d, entrantes: 0, salientesIa: 0, salientesHumano: 0 };
    if (m.direccion === "entrante") x.entrantes++; else if (m.sender_type === "human") x.salientesHumano++; else x.salientesIa++;
    waDias.set(d, x);
  }

  return {
    error: false as const,
    totales: {
      llamadas: tokens.length,
      tokens: tokens.reduce((s, f) => s + f.input_tokens + f.output_tokens + f.cache_read_tokens + f.cache_write_tokens, 0),
      costo: porFuncion.reduce((s, g) => s + (g.costo ?? 0), 0),
      sinPrecio: porFuncion.some((g) => g.sinPrecio),
    },
    porFuncion, porModelo, porCliente,
    porDia: [...dias.values()].sort((a, b) => b.dia.localeCompare(a.dia)),
    voz: [...new Set(voz.map((f) => f.feature))].map((feature) => { const g = voz.filter((f) => f.feature === feature); return { feature, sesiones: g.length, segundos: g.reduce((s, f) => s + (f.seconds ?? 0), 0) }; }),
    whatsapp: {
      entrantes: wa.filter((m) => m.direccion === "entrante").length,
      salientesIa: wa.filter((m) => m.direccion !== "entrante" && m.sender_type !== "human").length,
      salientesHumano: wa.filter((m) => m.direccion !== "entrante" && m.sender_type === "human").length,
      porDia: [...waDias.values()].sort((a, b) => b.dia.localeCompare(a.dia)),
    },
  };
}
