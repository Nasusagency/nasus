import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { DURACION_MAX_MS, MARGEN_MS, type Prueba, type Asistente, type Intencion, type Resultado } from "./pruebas";

const CAMPOS = "id,inicio,fin,asistente,intencion,guion,resultado,notas";

/** Pruebas cuya ventana toca el rango [desde, ahora]. Lista vacía si la tabla no existe o falla. */
export async function pruebasDesde(desde: string): Promise<Prueba[]> {
  const supabase = createServiceClient();
  if (!supabase) return [];
  const limite = new Date(Date.parse(desde) - DURACION_MAX_MS - MARGEN_MS).toISOString();
  const { data, error } = await supabase.from("laberinto_pruebas").select(CAMPOS).gte("inicio", limite).order("inicio", { ascending: false }).limit(1000);
  if (error) return [];
  return (data ?? []) as Prueba[];
}

export async function listarPruebas(limit = 40): Promise<Prueba[] | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("laberinto_pruebas").select(CAMPOS).order("inicio", { ascending: false }).limit(limit);
  if (error) return null;
  return (data ?? []) as Prueba[];
}

export async function iniciarPrueba(p: { asistente: Asistente; intencion: Intencion; guion: string }): Promise<number | null> {
  const supabase = createServiceClient();
  if (!supabase) return null;
  // Una prueba abierta a la vez: cerrar las que sigan abiertas antes de empezar otra.
  const { data: abiertas } = await supabase.from("laberinto_pruebas").select("id").is("fin", null).limit(20);
  for (const a of abiertas ?? []) await terminarPrueba(a.id);
  const { data, error } = await supabase.from("laberinto_pruebas").insert(p).select("id").single();
  if (error) return null;
  return data?.id ?? null;
}

export async function terminarPrueba(id: number): Promise<boolean> {
  const supabase = createServiceClient();
  if (!supabase) return false;
  const { data } = await supabase.from("laberinto_pruebas").select("inicio").eq("id", id).is("fin", null).maybeSingle();
  if (!data) return false;
  // Una prueba olvidada no debe tapar horas de tráfico orgánico: la ventana nunca pasa de 30 min.
  const fin = new Date(Math.min(Date.now(), Date.parse(data.inicio) + DURACION_MAX_MS)).toISOString();
  const { error } = await supabase.from("laberinto_pruebas").update({ fin }).eq("id", id).is("fin", null);
  return !error;
}

export async function anotarPrueba(id: number, cambios: { resultado?: Resultado | null; notas?: string | null }): Promise<boolean> {
  const supabase = createServiceClient();
  if (!supabase) return false;
  const { error } = await supabase.from("laberinto_pruebas").update(cambios).eq("id", id);
  return !error;
}
