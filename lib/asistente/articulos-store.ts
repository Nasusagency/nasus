import "server-only";
import { NOMBRE_PROVISIONAL } from "./core";

import { createServiceClient } from "@/lib/supabase/service";
import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import {
  ARTICULOS_MES, ESQUEMA_ARTICULO, SYSTEM_ARTICULO, aSlug, limpiarRedaccion, mensajeArticulo, slugNegocio, textoBorradorListo,
  type EstadoArticulo,
  TEMA_AUTO,
} from "./articulos";
import { tokenArticulo } from "./articulos-token";

/**
 * Artículos del negocio (módulo «seo»). El dueño los pide por WhatsApp; la redacción corre en
 * /api/internal/asistente/articulos (maxDuration 300) porque el webhook solo tiene 30 s.
 * Siempre filtrado por espacio_id; errores solo con código.
 */

const MODELO = () => process.env.ARTICULOS_MODEL || "claude-sonnet-5-5";
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

export interface Articulo {
  id: string; espacio_id: string; slug: string | null; tema: string; detalles: string | null; titulo: string | null; descripcion: string | null;
  cuerpo: string | null; estado: EstadoArticulo; solicitado_por: string | null; created_at: string; updated_at: string; publicado_at: string | null;
}
const COLS = "id,espacio_id,slug,tema,detalles,titulo,descripcion,cuerpo,estado,solicitado_por,created_at,updated_at,publicado_at";

export const enlaceVista = (id: string) => `${sitio()}/n/vista/${id}?t=${tokenArticulo("vista", id) ?? ""}`;
export const enlacePublico = (negocio: string, slug: string) => `${sitio()}/n/${negocio}/${slug}`;

/** Crea el pedido y arranca la redacción. Devuelve el texto para el dueño. */
export async function pedirArticulo(espacioId: string, numero: string, pedido: { tema: string; detalles: string | null }): Promise<string> {
  const inicioMes = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString();
  const { data: recientes, error: e1 } = await db().from("asistente_articulos").select("estado,created_at").eq("espacio_id", espacioId).gte("created_at", inicioMes);
  if (e1) throw new Error("asistente_articulos_lectura");
  // Uno a la vez (un «generando» de más de 10 min se da por perdido) y tope mensual.
  const enCurso = (recientes ?? []).some((a) => a.estado === "generando" && Date.now() - Date.parse(a.created_at) < 10 * 60_000);
  if (enCurso) return "Ya estoy escribiendo un artículo; en unos minutos te mando el enlace para revisarlo.";
  if ((recientes ?? []).filter((a) => a.estado !== "error").length >= ARTICULOS_MES) return `Este mes ya pediste ${ARTICULOS_MES} artículos, el máximo de tu plan. El mes que entra seguimos.`;
  const { data, error } = await db().from("asistente_articulos").insert({ espacio_id: espacioId, tema: pedido.tema, detalles: pedido.detalles, solicitado_por: numero, estado: "generando" }).select("id").single();
  if (error || !data) throw new Error("asistente_articulos_guardar");
  const ok = await dispararRedaccion(data.id);
  if (!ok) {
    await db().from("asistente_articulos").update({ estado: "error", updated_at: new Date().toISOString() }).eq("id", data.id);
    return "No pude empezar a escribir el artículo ahora. Pídemelo de nuevo en unos minutos.";
  }
  if (pedido.tema === TEMA_AUTO) return "✍️ Va. Elijo un buen tema para tu negocio y lo escribo. En unos minutos te mando el enlace para que lo leas antes de publicarlo.";
  return `✍️ Va. Escribo un artículo sobre «${pedido.tema}» y en unos minutos te mando el enlace para que lo leas antes de publicarlo.`;
}

async function dispararRedaccion(id: string): Promise<boolean> {
  const token = tokenArticulo("generar", id);
  if (!token) return false;
  try {
    const res = await fetch(`${sitio()}/api/internal/asistente/articulos`, {
      method: "POST", headers: { "content-type": "application/json", "x-articulo-token": token },
      body: JSON.stringify({ id }), signal: AbortSignal.timeout(8_000),
    });
    return res.status === 202;
  } catch {
    return false;
  }
}

/** Redacta (Sonnet, salida estructurada), deja el borrador y le manda al dueño el enlace de vista previa. */
export async function redactarArticulo(id: string): Promise<void> {
  const { data: a } = await db().from("asistente_articulos").select(COLS).eq("id", id).eq("estado", "generando").maybeSingle();
  const art = a as Articulo | null;
  if (!art) return;
  const fallo = async (codigo: string) => {
    console.error("[asistente] articulo:", codigo);
    await db().from("asistente_articulos").update({ estado: "error", updated_at: new Date().toISOString() }).eq("id", id);
    if (art.solicitado_por) await sendWhatsAppText(art.solicitado_por, "No pude terminar tu artículo. Pídemelo de nuevo, de preferencia con un poco más de detalle.").catch(() => null);
  };
  try {
    const [{ data: esp }, { data: prods }] = await Promise.all([
      db().from("asistente_espacios").select("nombre,sector,giro").eq("id", art.espacio_id).single(),
      db().from("asistente_productos").select("nombre").eq("espacio_id", art.espacio_id).limit(40),
    ]);
    if (!esp) return fallo("sin_espacio");
    const model = MODELO();
    const msg = await getAnthropic().messages.create({
      model, max_tokens: 6000,
      system: [{ type: "text", text: SYSTEM_ARTICULO }],
      messages: [{ role: "user", content: mensajeArticulo({ nombre: esp.nombre, sector: esp.sector, giro: esp.giro, productos: (prods ?? []).map((p) => p.nombre) }, { tema: art.tema, detalles: art.detalles }) }],
      output_config: { format: { type: "json_schema", schema: ESQUEMA_ARTICULO } },
    });
    registrarConsumo({ provider: "anthropic", model, feature: "asistente_articulo", cliente: art.espacio_id, ...usoAnthropic(msg.usage) });
    if ((msg.stop_reason as string) === "refusal" || msg.stop_reason === "max_tokens") return fallo(String(msg.stop_reason));
    const texto = msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
    let red;
    try { red = limpiarRedaccion(JSON.parse(texto)); } catch { red = null; }
    if (!red) return fallo("salida_invalida");
    const { error } = await db().from("asistente_articulos").update({ ...red, estado: "borrador", updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return fallo("guardar");
    if (art.solicitado_por) await sendWhatsAppText(art.solicitado_por, textoBorradorListo(red.titulo, enlaceVista(id))).catch(() => null);
  } catch (err) {
    await fallo(err instanceof Error ? err.message.slice(0, 40) : "error");
  }
}

/** Borrador más reciente del espacio (para PUBLICAR / DESCARTAR). */
export async function borradorReciente(espacioId: string): Promise<Articulo | null> {
  const { data, error } = await db().from("asistente_articulos").select(COLS).eq("espacio_id", espacioId).eq("estado", "borrador").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("asistente_articulos_lectura");
  return data as Articulo | null;
}

/** Asegura el slug público del negocio (se fija la primera vez y no cambia). */
async function slugPublicoDe(espacioId: string): Promise<string> {
  const { data: esp, error } = await db().from("asistente_espacios").select("nombre,slug_publico").eq("id", espacioId).single();
  if (error || !esp) throw new Error("asistente_espacio_lectura");
  if (esp.slug_publico) return esp.slug_publico;
  for (let n = 0; n < 20; n++) {
    const slug = slugNegocio(esp.nombre, n);
    const { error: e } = await db().from("asistente_espacios").update({ slug_publico: slug }).eq("id", espacioId).is("slug_publico", null);
    if (!e) {
      const { data } = await db().from("asistente_espacios").select("slug_publico").eq("id", espacioId).single();
      if (data?.slug_publico) return data.slug_publico;
    }
  }
  throw new Error("asistente_slug_publico");
}

export async function publicarArticulo(espacioId: string, art: Articulo, negocio: string): Promise<string> {
  // El slug público del negocio se fija al primer artículo: con el nombre provisional quedaría «mi-negocio».
  if (negocio === NOMBRE_PROVISIONAL) return "Antes de publicar, dime cómo se llama tu negocio: escribe «Mi negocio se llama …».";
  const negocioSlug = await slugPublicoDe(espacioId);
  const base = aSlug(art.titulo ?? art.tema, 70) || `articulo-${art.id.slice(0, 8)}`;
  let slug = "";
  for (let n = 0; n < 20 && !slug; n++) {
    const intento = n ? `${base}-${n + 1}` : base;
    const ahora = new Date().toISOString();
    const { error } = await db().from("asistente_articulos").update({ slug: intento, estado: "publicado", publicado_at: ahora, updated_at: ahora })
      .eq("id", art.id).eq("espacio_id", espacioId).eq("estado", "borrador");
    if (!error) slug = intento;
    else if (error.code !== "23505") throw new Error("asistente_articulos_publicar");
  }
  if (!slug) throw new Error("asistente_articulos_slug");
  const url = enlacePublico(negocioSlug, slug);
  await avisarAdmin(`📰 ${negocio.slice(0, 80)} publicó un artículo (Nasus Assistant): «${(art.titulo ?? "").slice(0, 100)}»\n${url}`, {
    motivo: "Artículo publicado", contacto: negocio.slice(0, 60), enlace: `${sitio()}/admin/asistente`,
  }).catch(() => null);
  return `✅ Publicado:\n${url}\n\nCompártelo en tus redes o con tus clientes. Si quieres otro, pídemelo con el tema.`;
}

export async function descartarArticulo(espacioId: string, id: string): Promise<void> {
  await db().from("asistente_articulos").update({ estado: "descartado", updated_at: new Date().toISOString() }).eq("id", id).eq("espacio_id", espacioId).eq("estado", "borrador");
}

/** Retiro desde el admin de Nasus: deja de mostrarse y sale del sitemap. */
export async function retirarArticulo(espacioId: string, id: string): Promise<void> {
  const { error } = await db().from("asistente_articulos").update({ estado: "descartado", updated_at: new Date().toISOString() }).eq("id", id).eq("espacio_id", espacioId);
  if (error) throw new Error("asistente_articulos_retirar");
}

// ── Lectura pública ─────────────────────────────────────────────────────────

export interface NegocioPublico { id: string; nombre: string; slug_publico: string }

export async function negocioPublico(slug: string): Promise<NegocioPublico | null> {
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(slug)) return null;
  const c = createServiceClient();
  if (!c) return null;
  const { data } = await c.from("asistente_espacios").select("id,nombre,slug_publico").eq("slug_publico", slug).maybeSingle();
  return data as NegocioPublico | null;
}

/** Todos los artículos del espacio (para el tablero), del más reciente al más viejo. */
export async function listarArticulos(espacioId: string): Promise<{ articulos: Articulo[]; negocio: string | null }> {
  const [a, e] = await Promise.all([
    db().from("asistente_articulos").select(COLS).eq("espacio_id", espacioId).neq("estado", "descartado").order("created_at", { ascending: false }).limit(100),
    db().from("asistente_espacios").select("slug_publico").eq("id", espacioId).single(),
  ]);
  if (a.error) throw new Error("asistente_articulos_lectura");
  return { articulos: (a.data ?? []) as Articulo[], negocio: (e.data?.slug_publico as string | null) ?? null };
}

export async function articulosPublicados(espacioId: string): Promise<Articulo[]> {
  const c = createServiceClient();
  if (!c) return [];
  const { data } = await c.from("asistente_articulos").select(COLS).eq("espacio_id", espacioId).eq("estado", "publicado").order("publicado_at", { ascending: false }).limit(200);
  return (data ?? []) as Articulo[];
}

export async function articuloPublicado(espacioId: string, slug: string): Promise<Articulo | null> {
  if (!/^[a-z0-9][a-z0-9-]{2,80}$/.test(slug)) return null;
  const c = createServiceClient();
  if (!c) return null;
  const { data } = await c.from("asistente_articulos").select(COLS).eq("espacio_id", espacioId).eq("slug", slug).eq("estado", "publicado").maybeSingle();
  return data as Articulo | null;
}

/** Vista previa del borrador (el token ya se verificó). */
export async function articuloParaVista(id: string): Promise<(Articulo & { negocio: string }) | null> {
  const c = createServiceClient();
  if (!c) return null;
  const { data } = await c.from("asistente_articulos").select(COLS).eq("id", id).in("estado", ["borrador", "publicado"]).maybeSingle();
  if (!data) return null;
  const { data: esp } = await c.from("asistente_espacios").select("nombre").eq("id", data.espacio_id).single();
  return { ...(data as Articulo), negocio: esp?.nombre ?? "" };
}

/** Para el sitemap: todos los publicados con el slug de su negocio. */
export async function articulosParaSitemap(): Promise<Array<{ negocio: string; slug: string; fecha: string }>> {
  const c = createServiceClient();
  if (!c) return [];
  const { data } = await c.from("asistente_articulos").select("slug,publicado_at,espacio_id").eq("estado", "publicado").limit(2000);
  if (!data?.length) return [];
  const ids = [...new Set(data.map((a) => a.espacio_id))];
  const { data: esps } = await c.from("asistente_espacios").select("id,slug_publico").in("id", ids);
  const slugs = new Map((esps ?? []).map((e) => [e.id, e.slug_publico as string | null]));
  return data.flatMap((a) => {
    const negocio = slugs.get(a.espacio_id);
    return negocio && a.slug ? [{ negocio, slug: a.slug, fecha: (a.publicado_at ?? "").slice(0, 10) }] : [];
  });
}
