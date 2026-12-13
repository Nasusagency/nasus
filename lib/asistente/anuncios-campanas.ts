import "server-only";
/**
 * Lanzar anuncios en Meta, fase 2 (docs/asistente-anuncios-meta.md): campañas desde el tablero.
 * Todo se crea EN PAUSA en la cuenta del propio negocio, con su token (Vault). Encender es otro paso: solo el
 * dueño, escribiendo ANUNCIAR, y el código revisa topes y campañas activas. Pausar lo puede hacer el dueño o un
 * encargado. Token en el encabezado Authorization + appsecret_proof; errores solo como código. Sin PII.
 */
import { createHmac } from "node:crypto";
import sharp from "sharp";
import { createServiceClient } from "@/lib/supabase/service";
import { cuentasRedesDe } from "./redes-store";
import { credenciales, cuentasAnunciosMetaDe, tokenAnuncios } from "./anuncios-cuentas";
import {
  OBJETIVOS_ANUNCIO, TOPES_ANUNCIOS, VIGENCIA_BORRADOR_DIAS, centavos, estadoDesdeMeta, nombreZona, segmentacionMeta, validarCampana,
  type CampanaValida, type EstadoCampana,
} from "./anuncios-crear";
import type { Plan } from "./core";

const version = () => process.env.META_GRAPH_VERSION || "v23.0";
const GRAPH = () => `https://graph.facebook.com/${version()}`;
const MAX_IMAGEN = 4 * 1024 * 1024;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_supabase");
  return c;
}

export interface Campana {
  id: string; cuenta_id: string; pedida_por: string | null; nombre: string; objetivo: "trafico" | "reconocimiento"; diario_mxn: number; dias: number; zona: string | null;
  meta_campana_id: string | null; meta_conjunto_id: string | null; meta_anuncio_id: string | null; estado: EstadoCampana; estado_meta: string | null; error: string | null;
  confirmada_at: string | null; inicio_at: string | null; fin_at: string | null; gasto: number | null; impresiones: number | null; clics: number | null; revisada_at: string | null; created_at: string; updated_at: string;
}
const COLS = "id,cuenta_id,pedida_por,nombre,objetivo,diario_mxn,dias,zona,meta_campana_id,meta_conjunto_id,meta_anuncio_id,estado,estado_meta,error,confirmada_at,inicio_at,fin_at,gasto,impresiones,clics,revisada_at,created_at,updated_at";

/** Cuántas campañas preparó hoy el espacio (tope diario contra abuso). */
export async function creadasHoy(espacioId: string): Promise<number> {
  const { count } = await db().from("asistente_campanas").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  return count ?? 0;
}

export async function listarCampanas(espacioId: string): Promise<Campana[]> {
  const { data, error } = await db().from("asistente_campanas").select(COLS).eq("espacio_id", espacioId).neq("estado", "descartada").order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error("asistente_campanas_lectura");
  return (data ?? []) as Campana[];
}
async function campana(espacioId: string, id: string): Promise<Campana | null> {
  const { data } = await db().from("asistente_campanas").select(COLS).eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  return (data as Campana | null) ?? null;
}
const actualizar = (espacioId: string, id: string, cambios: Record<string, unknown>) =>
  db().from("asistente_campanas").update({ ...cambios, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId).eq("id", id);

// ── Graph API ───────────────────────────────────────────────────────────────

class ErrorMeta extends Error {}
/** Código corto y sin datos: «meta_<code>[_<subcode>]». */
async function codigoError(r: Response | null): Promise<string> {
  if (!r) return "meta_red";
  const j = await r.json().catch(() => null) as { error?: { code?: unknown; error_subcode?: unknown } } | null;
  const c = Number(j?.error?.code), s = Number(j?.error?.error_subcode);
  return Number.isInteger(c) ? `meta_${c}${Number.isInteger(s) ? `_${s}` : ""}`.slice(0, 40) : `meta_http_${r.status}`;
}
function prueba(token: string): string {
  const c = credenciales();
  return c ? createHmac("sha256", c.secret).update(token).digest("hex") : "";
}
async function graph(token: string, metodo: "GET" | "POST", ruta: string, campos: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(campos)) if (v !== undefined && v !== null) p.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const proof = prueba(token);
  if (proof) p.set("appsecret_proof", proof);
  const url = metodo === "GET" ? `${GRAPH()}/${ruta}?${p}` : `${GRAPH()}/${ruta}`;
  const r = await fetch(url, {
    method: metodo, cache: "no-store", signal: AbortSignal.timeout(20_000),
    headers: { authorization: `Bearer ${token}`, ...(metodo === "POST" ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: metodo === "POST" ? p.toString() : undefined,
  }).catch(() => null);
  if (!r?.ok) throw new ErrorMeta(await codigoError(r));
  return await r.json().catch(() => ({})) as Record<string, unknown>;
}
const idDe = (j: Record<string, unknown>) => {
  const id = typeof j.id === "string" ? j.id : "";
  if (!/^[0-9]{1,30}$/.test(id)) throw new ErrorMeta("meta_sin_id");
  return id;
};

async function tokenCuenta(espacioId: string, cuentaId: string): Promise<string> {
  const t = await tokenAnuncios(espacioId, cuentaId);
  if (!t?.access || (t.expira && Date.parse(t.expira) <= Date.now())) throw new ErrorMeta("sin_token");
  return t.access;
}

// ── Zonas ───────────────────────────────────────────────────────────────────

export interface ZonaEncontrada { key: string; nombre: string; tipo: "ciudad" | "region" }
/** Busca ciudades y estados de México con el token del negocio (lo único que sale es lo que escribió). */
export async function buscarZonas(espacioId: string, q: string): Promise<ZonaEncontrada[]> {
  const cuenta = (await cuentasAnunciosMetaDe(espacioId)).find((c) => c.estado === "conectada");
  if (!cuenta) return [];
  const token = await tokenCuenta(espacioId, cuenta.cuenta_id);
  const j = await graph(token, "GET", "search", { type: "adgeolocation", q, location_types: ["city", "region"], country_code: "MX", limit: "8" });
  const out: ZonaEncontrada[] = [];
  for (const z of Array.isArray(j.data) ? j.data as Record<string, unknown>[] : []) {
    const key = typeof z.key === "string" || typeof z.key === "number" ? String(z.key) : "";
    const tipo = z.type === "city" ? "ciudad" : z.type === "region" ? "region" : null;
    const nombre = typeof z.name === "string" ? z.name.slice(0, 60) : "";
    const region = typeof z.region === "string" && tipo === "ciudad" ? `, ${z.region.slice(0, 40)}` : "";
    if (/^[0-9]{1,15}$/.test(key) && tipo && nombre) out.push({ key, tipo, nombre: `${nombre}${region}` });
  }
  return out;
}

// ── Crear en pausa ──────────────────────────────────────────────────────────

/** Imagen subida por el navegador → JPEG limpio (sin EXIF, ≤1440 px). null si no es una imagen válida. */
export async function normalizarImagen(bytes: Buffer, mime: string, max = MAX_IMAGEN): Promise<Buffer | null> {
  if (bytes.length === 0 || bytes.length > max || !/^image\/(jpeg|png|webp)$/.test(mime)) return null;
  // El tipo lo dice el navegador; se revisa el formato real antes de decodificar (nada de SVG, TIFF o GIF).
  const meta = await sharp(bytes, { limitInputPixels: 25_000_000 }).metadata().catch(() => null);
  if (!meta || !["jpeg", "png", "webp"].includes(meta.format ?? "")) return null;
  return sharp(bytes, { limitInputPixels: 25_000_000, sequentialRead: true }).rotate()
    .resize({ width: 1440, height: 1440, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer().catch(() => null);
}

export interface EspacioAnuncios { id: string; plan: Plan }
export type ResultadoCrear = { ok: true; id: string; campana: CampanaValida } | { ok: false; error: string };
export interface OrigenCampana { origen: "tablero" | "whatsapp"; waMedia?: string | null }

/**
 * Valida, guarda la fila «creando» (una a la vez por espacio) y arma en Meta campaña → conjunto → imagen →
 * creativo → anuncio, todo en PAUSA. Cada id se guarda al momento; si algo falla se borra lo creado en Meta.
 */
export async function crearEnPausa(e: EspacioAnuncios, miembroId: string | null, cuentaId: string, input: unknown, imagen: Buffer, origen: OrigenCampana = { origen: "tablero" }): Promise<ResultadoCrear> {
  const cuenta = (await cuentasAnunciosMetaDe(e.id)).find((c) => c.cuenta_id === cuentaId);
  if (!cuenta || cuenta.estado !== "conectada") return { ok: false, error: "sin_token" };
  const v = validarCampana(input, e.plan, cuenta.moneda, cuenta.estado_meta);
  if (!v.ok) return v;
  const c = v.campana;
  const redes = await cuentasRedesDe(e.id).catch(() => []);
  const pagina = redes.find((r) => r.red === "facebook" && r.estado === "conectada");
  if (!pagina) return { ok: false, error: "pagina" };
  const ig = redes.find((r) => r.red === "instagram" && r.estado === "conectada");

  const { data: fila, error } = await db().from("asistente_campanas").insert({
    espacio_id: e.id, cuenta_id: cuentaId, pedida_por: miembroId, nombre: c.nombre, objetivo: c.objetivo, diario_mxn: c.diario, dias: c.dias, zona: nombreZona(c.zona), estado: "creando",
    origen: origen.origen, wa_media: origen.waMedia ?? null,
  }).select("id").single();
  if (error || !fila) return { ok: false, error: error?.code === "23505" ? (/wa_media/.test(error.message ?? "") ? "duplicado" : "ocupado") : "fallo" };
  const id = (fila as { id: string }).id;

  let token = "", campanaMeta: string | null = null;
  try {
    token = await tokenCuenta(e.id, cuentaId);
    campanaMeta = await crearPiezas(e.id, id, token, cuentaId, c, imagen, pagina.cuenta_id, ig?.cuenta_id ?? null);
    await actualizar(e.id, id, { estado: "en_pausa", error: null });
    return { ok: true, id, campana: c };
  } catch (err) {
    const codigo = err instanceof ErrorMeta ? err.message : "fallo";
    // Lo que alcanzó a crearse se borra (borrar la campaña borra conjunto y anuncio).
    if (campanaMeta || token) {
      const { data } = await db().from("asistente_campanas").select("meta_campana_id").eq("espacio_id", e.id).eq("id", id).maybeSingle();
      const cm = (data as { meta_campana_id: string | null } | null)?.meta_campana_id;
      if (cm) await graph(token, "POST", cm, { status: "DELETED" }).catch(() => null);
    }
    await actualizar(e.id, id, { estado: "error", error: codigo.slice(0, 60) });
    return { ok: false, error: codigo === "sin_token" ? "sin_token" : "fallo" };
  }
}

async function crearPiezas(espacioId: string, id: string, token: string, cuentaId: string, c: CampanaValida, imagen: Buffer, pageId: string, igId: string | null): Promise<string> {
  const act = `act_${cuentaId}`, obj = OBJETIVOS_ANUNCIO[c.objetivo];
  const camp = idDe(await graph(token, "POST", `${act}/campaigns`, {
    name: c.nombre, objective: obj.meta, status: "PAUSED", special_ad_categories: [], is_adset_budget_sharing_enabled: false,
  }));
  await actualizar(espacioId, id, { meta_campana_id: camp });

  // Presupuesto total (lifetime_budget) y fecha de fin fija: Meta nunca pasa ese monto (con presupuesto diario puede
  // gastar hasta 1.75× en un día). Fechas provisionales: al encender se vuelven a fijar desde ese momento.
  const inicio = new Date(Date.now() + 60 * 60_000), fin = new Date(inicio.getTime() + c.dias * 86_400_000);
  const segmentacion = segmentacionMeta(c);
  segmentacion.publisher_platforms = igId ? ["facebook", "instagram"] : ["facebook"];
  const conjunto = idDe(await graph(token, "POST", `${act}/adsets`, {
    name: c.nombre, campaign_id: camp, status: "PAUSED", lifetime_budget: String(centavos(c.total)), billing_event: "IMPRESSIONS",
    optimization_goal: obj.optimizacion, bid_strategy: "LOWEST_COST_WITHOUT_CAP", start_time: inicio.toISOString(), end_time: fin.toISOString(),
    targeting: segmentacion, ...(c.objetivo === "trafico" ? { destination_type: "WEBSITE" } : {}),
  }));
  await actualizar(espacioId, id, { meta_conjunto_id: conjunto });

  const img = await graph(token, "POST", `${act}/adimages`, { bytes: imagen.toString("base64") });
  const hash = Object.values((img.images ?? {}) as Record<string, { hash?: unknown }>)[0]?.hash;
  if (typeof hash !== "string" || !/^[0-9a-f]{20,64}$/i.test(hash)) throw new ErrorMeta("meta_imagen");

  const historia: Record<string, unknown> = { page_id: pageId, ...(igId ? { instagram_user_id: igId } : {}) };
  historia[c.url ? "link_data" : "photo_data"] = c.url
    ? { image_hash: hash, link: c.url, message: c.texto, ...(c.titulo ? { name: c.titulo } : {}), call_to_action: { type: "LEARN_MORE", value: { link: c.url } } }
    : { image_hash: hash, caption: c.texto };
  const creativo = idDe(await graph(token, "POST", `${act}/adcreatives`, { name: c.nombre, object_story_spec: historia }));
  await actualizar(espacioId, id, { meta_creativo_id: creativo });

  const anuncio = idDe(await graph(token, "POST", `${act}/ads`, { name: c.nombre, adset_id: conjunto, creative: { creative_id: creativo }, status: "PAUSED" }));
  await actualizar(espacioId, id, { meta_anuncio_id: anuncio });
  return camp;
}

// ── Encender, pausar, descartar ─────────────────────────────────────────────

/**
 * Enciende una campaña en pausa. Quien llama ya revisó que sea el dueño y que escribió ANUNCIAR.
 * Toma la fila con un UPDATE condicional (estado → activando) para que dos clics no la enciendan dos veces.
 */
export async function encender(e: EspacioAnuncios, id: string, miembroId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  const topes = TOPES_ANUNCIOS[e.plan];
  if (!topes) return { ok: false, error: "no_incluido" };
  const c = await campana(e.id, id);
  if (!c || !["en_pausa", "pausada"].includes(c.estado) || !c.meta_campana_id || !c.meta_conjunto_id || !c.meta_anuncio_id) return { ok: false, error: "fallo" };
  // Reanudar solo si ya se encendió antes con fechas propias; si no, es un primer encendido (fechas desde hoy).
  const reanudar = c.estado === "pausada" && !!c.fin_at;
  if (!reanudar && Date.parse(c.created_at) < Date.now() - VIGENCIA_BORRADOR_DIAS * 86_400_000) return { ok: false, error: "vencido" };
  if (reanudar && Date.parse(c.fin_at!) <= Date.now()) return { ok: false, error: "vencido" };
  if (await activasDe(e.id) >= topes.activas) return { ok: false, error: "activas" };
  const cuenta = (await cuentasAnunciosMetaDe(e.id)).find((x) => x.cuenta_id === c.cuenta_id);
  if (!cuenta || cuenta.estado !== "conectada") return { ok: false, error: "sin_token" };
  if (cuenta.estado_meta !== 1) return { ok: false, error: "cuenta_inactiva" };

  const { data: tomada, error: et } = await db().from("asistente_campanas").update({ estado: "activando", updated_at: new Date().toISOString() })
    .eq("espacio_id", e.id).eq("id", id).eq("estado", c.estado).select("id");
  if (et || !(tomada ?? []).length) return { ok: false, error: "ocupado" };
  // El conteo de arriba no es atómico: ya con la fila tomada (solo una «activando» por espacio) se vuelve a contar.
  if (await activasDe(e.id, id) >= topes.activas) {
    await actualizar(e.id, id, { estado: c.estado });
    return { ok: false, error: "activas" };
  }

  let token = "";
  try {
    token = await tokenCuenta(e.id, c.cuenta_id);
    const inicio = new Date(), fin = reanudar ? new Date(c.fin_at!) : new Date(inicio.getTime() + c.dias * 86_400_000);
    if (!reanudar) await graph(token, "POST", c.meta_conjunto_id, { start_time: inicio.toISOString(), end_time: fin.toISOString() });
    await graph(token, "POST", c.meta_anuncio_id, { status: "ACTIVE" });
    await graph(token, "POST", c.meta_conjunto_id, { status: "ACTIVE" });
    await graph(token, "POST", c.meta_campana_id, { status: "ACTIVE" });
    // Condicional: si alguien pausó mientras tanto, gana la pausa y se vuelve a pausar en Meta.
    const { data: fin2 } = await db().from("asistente_campanas").update({
      estado: "activa", error: null, ...(reanudar ? {} : { inicio_at: inicio.toISOString(), fin_at: fin.toISOString() }),
      confirmada_por: miembroId, confirmada_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq("espacio_id", e.id).eq("id", id).eq("estado", "activando").select("id");
    if (!(fin2 ?? []).length) {
      await graph(token, "POST", c.meta_campana_id, { status: "PAUSED" }).catch(() => null);
      return { ok: false, error: "fallo" };
    }
    return { ok: true };
  } catch (err) {
    const codigo = (err instanceof ErrorMeta ? err.message : "fallo").slice(0, 60);
    // Pudo haber quedado encendida a medias (p. ej. Meta aplicó el último paso y no respondió a tiempo). Solo se
    // regresa a pausa si Meta confirma la pausa; si no, queda «activa» con el error: cuenta para el tope y el
    // botón de pausa la alcanza.
    const pausada = token ? await graph(token, "POST", c.meta_campana_id, { status: "PAUSED" }).then(() => true, () => false) : false;
    const sinTocar = !token; // sin token no se llamó a Meta
    await actualizar(e.id, id, { estado: pausada || sinTocar ? c.estado : "activa", error: codigo });
    return { ok: false, error: codigo === "sin_token" ? "sin_token" : "fallo" };
  }
}

/** Campañas que cuentan para el tope de activas (sin contar `excepto`). */
async function activasDe(espacioId: string, excepto?: string): Promise<number> {
  let q = db().from("asistente_campanas").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId).in("estado", ["activa", "activando"]);
  if (excepto) q = q.neq("id", excepto);
  const { count } = await q;
  return count ?? 0;
}

/**
 * Pausa una campaña (o todas con `id = null`). Pausar es idempotente en Meta, así que se pausa cualquier fila con
 * campaña en Meta que no esté terminada o descartada (incluye las que quedaron con error a medias).
 */
export async function pausar(espacioId: string, id: string | null): Promise<{ pausadas: number; fallidas: number }> {
  let q = db().from("asistente_campanas").select(COLS).eq("espacio_id", espacioId).not("meta_campana_id", "is", null).in("estado", id ? ["activa", "activando", "pausada", "en_pausa", "rechazada", "error"] : ["activa", "activando", "pausada", "rechazada", "error"]);
  if (id) q = q.eq("id", id);
  const { data } = await q;
  let pausadas = 0, fallidas = 0;
  for (const c of (data ?? []) as Campana[]) {
    if (!c.meta_campana_id) continue;
    try {
      const token = await tokenCuenta(espacioId, c.cuenta_id);
      await graph(token, "POST", c.meta_campana_id, { status: "PAUSED" });
      // Un borrador que nunca se encendió sigue siendo borrador; lo demás queda pausado.
      await actualizar(espacioId, c.id, { estado: c.estado === "en_pausa" ? "en_pausa" : c.estado === "error" ? "error" : "pausada", error: c.estado === "error" ? c.error : null });
      pausadas++;
    } catch (err) {
      await actualizar(espacioId, c.id, { error: (err instanceof ErrorMeta ? err.message : "fallo").slice(0, 60) });
      fallidas++;
    }
  }
  return { pausadas, fallidas };
}

/** Descarta una campaña que no está encendida: se borra en Meta y queda «descartada». */
export async function descartar(espacioId: string, id: string): Promise<boolean> {
  const c = await campana(espacioId, id);
  if (!c || ["activa", "activando", "creando", "descartada"].includes(c.estado)) return false;
  if (c.meta_campana_id && c.estado !== "terminada") {
    const token = await tokenCuenta(espacioId, c.cuenta_id).catch(() => null);
    if (token) await graph(token, "POST", c.meta_campana_id, { status: "DELETED" }).catch(() => null);
  }
  await actualizar(espacioId, id, { estado: "descartada" });
  return true;
}

// ── Revisar estado y números ────────────────────────────────────────────────

/**
 * Trae de Meta el estado del anuncio y lo gastado de las campañas encendidas (hasta 5, una vez cada 15 min).
 * Nunca lanza: lo que falle se queda como estaba. También descarta borradores vencidos y libera filas colgadas.
 */
export async function revisarCampanas(espacioId: string, lista: Campana[]): Promise<boolean> {
  let cambio = false;
  const ahora = Date.now();
  for (const c of lista) {
    if ((c.estado === "creando" || c.estado === "activando") && Date.parse(c.updated_at) < ahora - 10 * 60_000) {
      // Una corrida que murió a medias: se marca con error para que el dueño la descarte (nunca se reintenta sola).
      // Al encender a medias puede haber quedado algo activo en Meta: se pausa la campaña antes de liberarla.
      let estado: EstadoCampana = c.estado === "creando" ? "error" : "activa";
      if (c.estado === "activando" && c.meta_campana_id) {
        const token = await tokenCuenta(espacioId, c.cuenta_id).catch(() => null);
        if (token && await graph(token, "POST", c.meta_campana_id, { status: "PAUSED" }).then(() => true, () => false)) estado = "pausada";
      }
      // Sin pausa confirmada se queda «activa» (cuenta para el tope y el botón de pausa la alcanza).
      await actualizar(espacioId, c.id, { estado, error: "interrumpida" });
      cambio = true;
    }
  }
  const porRevisar = lista.filter((c) => ["activa", "pausada"].includes(c.estado) && c.meta_anuncio_id && c.meta_campana_id
    && (!c.revisada_at || Date.parse(c.revisada_at) < ahora - 15 * 60_000)).slice(0, 5);
  await Promise.all(porRevisar.map(async (c) => {
    try {
      const token = await tokenCuenta(espacioId, c.cuenta_id);
      const [ad, ins] = await Promise.all([
        graph(token, "GET", c.meta_anuncio_id!, { fields: "effective_status" }),
        graph(token, "GET", `${c.meta_campana_id}/insights`, { fields: "spend,impressions,clicks", date_preset: "maximum" }),
      ]);
      const efectivo = typeof ad.effective_status === "string" ? ad.effective_status.slice(0, 40) : null;
      const fila = (Array.isArray(ins.data) ? ins.data[0] : null) as Record<string, unknown> | null;
      const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };
      await actualizar(espacioId, c.id, {
        estado: estadoDesdeMeta(efectivo, c.estado, c.fin_at, ahora), estado_meta: efectivo,
        gasto: num(fila?.spend), impresiones: num(fila?.impressions), clics: num(fila?.clicks), revisada_at: new Date().toISOString(),
      });
      cambio = true;
    } catch {
      await actualizar(espacioId, c.id, { revisada_at: new Date().toISOString() });
    }
  }));
  return cambio;
}

/**
 * Respaldo: pausa en Meta las campañas de espacios que ya no pueden anunciar (vencidos, sin el módulo o sin plan
 * con topes). Lo llama el cron diario de anuncios; nunca lanza.
 */
export async function pausarSinAcceso(puedeAnunciar: (espacioId: string) => Promise<boolean>): Promise<number> {
  const { data } = await db().from("asistente_campanas").select("espacio_id").in("estado", ["activa", "activando"]).limit(500);
  const espacios = [...new Set(((data ?? []) as { espacio_id: string }[]).map((x) => x.espacio_id))];
  let n = 0;
  for (const id of espacios) {
    if (await puedeAnunciar(id).catch(() => true)) continue;
    n += (await pausar(id, null).catch(() => ({ pausadas: 0 }))).pausadas;
  }
  return n;
}
