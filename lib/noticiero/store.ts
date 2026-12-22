import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { normalizePhoneNumber } from "@/lib/whatsapp/groq-allowlist";

/** Lista del noticiero (migración 0098). RLS sin políticas: solo service role. En consola, solo códigos. */
export interface Suscriptor {
  id: string; numero: string; wa_id: string; estado: "activo" | "baja"; ultima_nota: string | null; giro: string | null; sesion_hasta: string | null;
}
export interface Ajustes { activo: boolean; diario: boolean; plantilla: boolean }
const CAMPOS = "id,numero,wa_id,estado,ultima_nota,giro,sesion_hasta";

const db = () => { const c = createServiceClient(); if (!c) throw new Error("noticiero_sin_base"); return c; };
const ahora = () => new Date().toISOString();
const falla = (codigo: string, error: { code?: string } | null) => { if (error) throw new Error(`noticiero_${codigo}_${error.code ?? "error"}`); };

export async function leerAjustes(): Promise<Ajustes> {
  const { data, error } = await db().from("noticiero_ajustes").select("activo,diario,plantilla").maybeSingle();
  falla("ajustes", error);
  return (data as Ajustes | null) ?? { activo: false, diario: false, plantilla: false };
}
export async function guardarAjustes(a: Partial<Ajustes>): Promise<void> {
  const { error } = await db().from("noticiero_ajustes").update({ ...a, updated_at: ahora() }).eq("id", true);
  falla("ajustes", error);
}

export async function suscriptorDe(from: string): Promise<Suscriptor | null> {
  const { data, error } = await db().from("noticiero_suscriptores").select(CAMPOS).eq("numero", normalizePhoneNumber(from)).maybeSingle();
  falla("leer", error);
  return data as Suscriptor | null;
}

/** Entra (o vuelve) a la lista. `nuevo` = hay que confirmarle el registro. */
export async function registrar(from: string, previo: Suscriptor | null, p: { texto: string; nota: string }): Promise<{ s: Suscriptor; nuevo: boolean }> {
  if (previo?.estado === "activo") return { s: previo, nuevo: false };
  const { data, error } = await db().from("noticiero_suscriptores").upsert({
    numero: normalizePhoneNumber(from), wa_id: from.replace(/\D/g, ""), estado: "activo", texto_alta: p.texto.slice(0, 300) || "(sin texto)",
    alta_at: ahora(), baja_at: null, updated_at: ahora(), ...(previo ? {} : { nota_origen: p.nota }),
  }, { onConflict: "numero" }).select(CAMPOS).single();
  falla("alta", error);
  return { s: data as Suscriptor, nuevo: true };
}

/** Sale de la lista. Lanza si no se pudo: nunca se confirma una baja que no quedó. */
export async function darBaja(id: string): Promise<void> {
  const { error } = await db().from("noticiero_suscriptores").update({ estado: "baja", baja_at: ahora(), sesion_hasta: null, updated_at: ahora() }).eq("id", id);
  falla("baja", error);
}

/** «BAJA» a secas: también saca del noticiero a quien esté en la lista. */
export async function bajaPorNumero(from: string): Promise<void> {
  const s = await suscriptorDe(from);
  if (s?.estado === "activo") await darBaja(s.id);
}

export async function anotar(id: string, p: Partial<Pick<Suscriptor, "ultima_nota" | "giro" | "sesion_hasta">>): Promise<void> {
  const { error } = await db().from("noticiero_suscriptores").update({ ...p, updated_at: ahora() }).eq("id", id);
  falla("anotar", error);
}

export async function notaEnviada(id: string, nota: string): Promise<void> {
  const { error } = await db().from("noticiero_envios").upsert({ suscriptor_id: id, nota, canal: "respuesta" }, { onConflict: "suscriptor_id,nota", ignoreDuplicates: true });
  falla("envio", error);
}

/** Aparta el envío del día antes de mandarlo: si ya estaba, otra corrida lo tiene y no se repite. */
export async function apartarEnvio(id: string, nota: string, canal: "texto" | "plantilla"): Promise<string | null> {
  const { data, error } = await db().from("noticiero_envios").insert({ suscriptor_id: id, nota, canal }).select("id").single();
  if (error?.code === "23505") return null;
  falla("apartar", error);
  return data!.id as string;
}
export async function envioFallido(envio: string, codigo: string): Promise<void> {
  await db().from("noticiero_envios").update({ error: codigo.slice(0, 60) }).eq("id", envio);
}

export async function activos(): Promise<Suscriptor[]> {
  const r = await leerTodo<Suscriptor>((a, b) => db().from("noticiero_suscriptores").select(CAMPOS).eq("estado", "activo").order("id").range(a, b));
  falla("activos", r.error as { code?: string } | null);
  return r.data;
}

/** Lo que ha recibido cada quien en los últimos días: para no repetir ni mandar dos el mismo día. */
export async function enviosDesde(desde: Date): Promise<{ suscriptor_id: string; nota: string; created_at: string }[]> {
  const r = await leerTodo<{ suscriptor_id: string; nota: string; created_at: string }>((a, b) => db().from("noticiero_envios").select("suscriptor_id,nota,created_at").gte("created_at", desde.toISOString()).order("created_at").order("id").range(a, b));
  falla("envios", r.error as { code?: string } | null);
  return r.data;
}

/** Números (como los manda Meta) que escribieron hace menos de 23 h: a ellos se les puede mandar texto normal. */
export async function conVentanaAbierta(): Promise<Set<string>> {
  const desde = new Date(Date.now() - 23 * 3_600_000).toISOString();
  const r = await leerTodo<{ numero: string }>((a, b) => db().from("whatsapp_mensajes").select("numero").eq("direccion", "entrante").gte("created_at", desde).order("created_at").order("id").range(a, b));
  falla("ventana", r.error as { code?: string } | null);
  return new Set(r.data.map((x) => x.numero));
}

export async function historial(conversationId: string): Promise<{ de: "persona" | "nasus"; texto: string }[]> {
  const { data, error } = await db().from("whatsapp_mensajes").select("direccion,contenido").eq("conversation_id", conversationId).neq("delivery_status", "failed").order("created_at", { ascending: false }).limit(6);
  if (error) return [];
  return ((data ?? []) as { direccion: string; contenido: string | null }[]).reverse().filter((m) => m.contenido).map((m) => ({ de: m.direccion === "entrante" ? "persona" as const : "nasus" as const, texto: m.contenido! }));
}

export interface Resumen { activos: number; bajas: number; altas7: number; porNota: [string, number][]; envios: { dia: string; enviados: number; fallidos: number }[] }
/** Para el panel: solo conteos, nunca números. */
export async function resumen(): Promise<Resumen> {
  const hace7 = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [s, e] = await Promise.all([
    leerTodo<{ estado: string; alta_at: string; nota_origen: string | null }>((a, b) => db().from("noticiero_suscriptores").select("estado,alta_at,nota_origen").order("id").range(a, b)),
    leerTodo<{ created_at: string; error: string | null }>((a, b) => db().from("noticiero_envios").select("created_at,error").neq("canal", "respuesta").gte("created_at", hace7).order("created_at").order("id").range(a, b)),
  ]);
  falla("resumen", (s.error ?? e.error) as { code?: string } | null);
  const porNota = new Map<string, number>(), dias = new Map<string, { enviados: number; fallidos: number }>();
  for (const x of s.data) if (x.nota_origen) porNota.set(x.nota_origen, (porNota.get(x.nota_origen) ?? 0) + 1);
  for (const x of e.data) {
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(x.created_at)), d = dias.get(dia) ?? { enviados: 0, fallidos: 0 };
    d[x.error ? "fallidos" : "enviados"]++; dias.set(dia, d);
  }
  return {
    activos: s.data.filter((x) => x.estado === "activo").length, bajas: s.data.filter((x) => x.estado === "baja").length,
    altas7: s.data.filter((x) => x.estado === "activo" && x.alta_at >= hace7).length,
    porNota: [...porNota].sort((a, b) => b[1] - a[1]), envios: [...dias].sort((a, b) => b[0].localeCompare(a[0])).map(([dia, d]) => ({ dia, ...d })),
  };
}
