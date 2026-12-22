import "server-only";
/**
 * Publicadores de YouTube, TikTok, X, LinkedIn y Pinterest. Mismas reglas que Meta y Threads: el token va en el
 * encabezado, nunca en la URL; los errores son solo códigos (`<red>_<código>`) y jamás el mensaje de la red.
 * Cada paso tiene un tope de 80 s en total. Lo que cambia por red:
 * - YouTube: sube el video y queda público (una llamada). Mientras Google no audite la app, los deja en privado.
 * - TikTok: deja el video en la bandeja del dueño, que lo publica desde su app (no exige elegir privacidad aquí).
 * - X y LinkedIn: suben el archivo, esperan a que procese y publican.
 * - Pinterest: la foto se publica por enlace; el video se sube y espera.
 */
import { paraX, partesLinkedIn, tituloDe, type Destino, type TipoMedio } from "./publicaciones";
import type { Paso } from "./publicar-meta";

const TOPE_MS = 80_000;
const MINUTOS = 45;
type Leer = () => Promise<{ bytes: Buffer; mime: string } | null>;
export interface Entrada { d: Destino; token: string; tipo: TipoMedio; texto: string; medio: string | null; leer: Leer }

class Fallo extends Error {}
const corto = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[^a-z0-9_-]/gi, "").slice(0, 45) : "");

/** Una petición. Lanza `<red>_<código>`; `codigo` saca el código propio de esa red si lo trae. */
async function pedir(red: string, url: string, init: RequestInit, s: AbortSignal, codigo?: (j: Record<string, unknown>) => unknown): Promise<{ r: Response; j: Record<string, unknown> }> {
  const r = await fetch(url, { ...init, signal: s, cache: "no-store" }).catch(() => null);
  if (!r) throw new Fallo(`${red}_red`);
  const j = await r.json().catch(() => ({})) as Record<string, unknown>;
  const propio = codigo ? corto(codigo(j)) : "";
  if (!r.ok || (propio && propio !== "ok")) throw new Fallo(`${red}_${r.status === 401 ? 401 : r.status === 429 ? 429 : propio || r.status}`);
  return { r, j };
}
const jsonInit = (token: string, cuerpo: unknown, extra: Record<string, string> = {}): RequestInit => ({ method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=UTF-8", ...extra }, body: JSON.stringify(cuerpo) });
const auth = (token: string, extra: Record<string, string> = {}): RequestInit => ({ headers: { authorization: `Bearer ${token}`, ...extra } });
const obj = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const cuerpo = (b: Buffer) => new Uint8Array(b) as unknown as BodyInit;
const vencio = (d: Destino) => !!d.desde && Date.now() - Date.parse(d.desde) > MINUTOS * 60_000;
/** Las direcciones de subida las da la red: solo se le manda el archivo a su propio dominio. */
function destinoSeguro(v: unknown, dominios: string[], codigo: string): string {
  try {
    const u = new URL(String(v));
    if (u.protocol === "https:" && dominios.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`))) return u.toString();
  } catch { /* sin dirección */ }
  throw new Fallo(codigo);
}
async function archivo(leer: Leer) { const a = await leer(); if (!a) throw new Fallo("archivo"); return a; }

// ── YouTube ─────────────────────────────────────────────────────────────────
async function youtube(e: Entrada, s: AbortSignal): Promise<Paso> {
  const razon = (j: Record<string, unknown>) => (obj(j.error).errors as Array<{ reason?: string }> | undefined)?.[0]?.reason;
  const a = await archivo(e.leer);
  const ini = await pedir("youtube", "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", jsonInit(e.token, {
    snippet: { title: tituloDe(e.texto, 100, "Video"), description: e.texto.replace(/[<>]/g, "") },
    status: { privacyStatus: "public", selfDeclaredMadeForKids: false },
  }, { "x-upload-content-type": a.mime, "x-upload-content-length": String(a.bytes.length) }), s, razon);
  const subir = destinoSeguro(ini.r.headers.get("location"), ["googleapis.com"], "youtube_sin_id");
  const { j } = await pedir("youtube", subir, { method: "PUT", headers: { authorization: `Bearer ${e.token}`, "content-type": a.mime }, body: cuerpo(a.bytes) }, s, razon);
  const id = typeof j.id === "string" && /^[\w-]{6,20}$/.test(j.id) ? j.id : null;
  return id ? { estado: "publicada", ref: id, url: `https://www.youtube.com/watch?v=${id}` } : { estado: "error", error: "youtube_sin_id" };
}

// ── TikTok ──────────────────────────────────────────────────────────────────
async function tiktok(e: Entrada, s: AbortSignal): Promise<Paso> {
  const codigo = (j: Record<string, unknown>) => obj(j.error).code;
  if (!e.d.contenedor) {
    const a = await archivo(e.leer), n = a.bytes.length;
    const { j } = await pedir("tiktok", "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/", jsonInit(e.token, { source_info: { source: "FILE_UPLOAD", video_size: n, chunk_size: n, total_chunk_count: 1 } }), s, codigo);
    const d = obj(j.data), id = typeof d.publish_id === "string" && /^[\w.~-]{1,120}$/.test(d.publish_id) ? d.publish_id : null;
    if (!id) return { estado: "error", error: "tiktok_sin_id" };
    await pedir("tiktok", destinoSeguro(d.upload_url, ["tiktokapis.com", "tiktok.com"], "tiktok_sin_id"), { method: "PUT", headers: { "content-type": a.mime, "content-range": `bytes 0-${n - 1}/${n}` }, body: cuerpo(a.bytes) }, s);
    return { estado: "procesando", contenedor: id };
  }
  const { j } = await pedir("tiktok", "https://open.tiktokapis.com/v2/post/publish/status/fetch/", jsonInit(e.token, { publish_id: e.d.contenedor }), s, codigo);
  const st = obj(j.data).status;
  if (st === "SEND_TO_USER_INBOX" || st === "PUBLISH_COMPLETE") return { estado: "publicada", ref: e.d.contenedor.slice(0, 80), url: null };
  if (st === "FAILED") return { estado: "error", error: "tiktok_proceso" };
  return vencio(e.d) ? { estado: "error", error: "tiktok_tiempo" } : { estado: "procesando", contenedor: e.d.contenedor };
}

// ── X ───────────────────────────────────────────────────────────────────────
const X = "https://api.x.com/2";
const TROZO = 4 * 1024 * 1024;
async function x(e: Entrada, s: AbortSignal): Promise<Paso> {
  const idDe = (j: Record<string, unknown>) => { const v = obj(j.data).id; return typeof v === "string" && /^\d{1,30}$/.test(v) ? v : null; };
  if (!e.d.contenedor) {
    const a = await archivo(e.leer);
    if (e.tipo === "imagen") {
      const f = new FormData();
      f.set("media", new Blob([new Uint8Array(a.bytes)], { type: a.mime }), "foto.jpg"); f.set("media_category", "tweet_image"); f.set("media_type", a.mime);
      const id = idDe((await pedir("x", `${X}/media/upload`, { method: "POST", headers: { authorization: `Bearer ${e.token}` }, body: f }, s)).j);
      return id ? { estado: "procesando", contenedor: id, seguir: true } : { estado: "error", error: "x_sin_id" };
    }
    const id = idDe((await pedir("x", `${X}/media/upload/initialize`, jsonInit(e.token, { media_type: a.mime, total_bytes: a.bytes.length, media_category: "tweet_video" }), s)).j);
    if (!id) return { estado: "error", error: "x_sin_id" };
    for (let i = 0; i * TROZO < a.bytes.length; i++) {
      const f = new FormData();
      f.set("segment_index", String(i)); f.set("media", new Blob([new Uint8Array(a.bytes.subarray(i * TROZO, (i + 1) * TROZO))], { type: a.mime }), "video");
      await pedir("x", `${X}/media/upload/${id}/append`, { method: "POST", headers: { authorization: `Bearer ${e.token}` }, body: f }, s);
    }
    await pedir("x", `${X}/media/upload/${id}/finalize`, { method: "POST", ...auth(e.token) }, s);
    return { estado: "procesando", contenedor: id };
  }
  if (e.tipo === "video") {
    const { j } = await pedir("x", `${X}/media/upload?command=STATUS&media_id=${e.d.contenedor}`, auth(e.token), s);
    const st = obj(obj(j.data).processing_info).state;
    if (st === "failed") return { estado: "error", error: "x_proceso" };
    if (st && st !== "succeeded") return vencio(e.d) ? { estado: "error", error: "x_tiempo" } : { estado: "procesando", contenedor: e.d.contenedor };
  }
  const id = idDe((await pedir("x", `${X}/tweets`, jsonInit(e.token, { text: paraX(e.texto), media: { media_ids: [e.d.contenedor] } }), s)).j);
  return id ? { estado: "publicada", ref: id, url: `https://x.com/i/web/status/${id}` } : { estado: "error", error: "x_sin_id" };
}

// ── LinkedIn (perfil) ───────────────────────────────────────────────────────
const LI = "https://api.linkedin.com/rest";
async function linkedin(e: Entrada, s: AbortSignal): Promise<Paso> {
  const v = { "linkedin-version": process.env.LINKEDIN_VERSION || "202609", "x-restli-protocol-version": "2.0.0" };
  const autor = `urn:li:person:${e.d.cuenta_id}`;
  const urn = (x: unknown, clase: string) => (typeof x === "string" && new RegExp(`^urn:li:${clase}:[\\w-]{1,120}$`).test(x) ? x : null);
  if (!e.d.contenedor) {
    const a = await archivo(e.leer);
    if (e.tipo === "imagen") {
      const val = obj((await pedir("linkedin", `${LI}/images?action=initializeUpload`, jsonInit(e.token, { initializeUploadRequest: { owner: autor } }, v), s)).j.value);
      const id = urn(val.image, "image");
      if (!id) return { estado: "error", error: "linkedin_sin_id" };
      await pedir("linkedin", destinoSeguro(val.uploadUrl, ["linkedin.com"], "linkedin_sin_id"), { method: "PUT", headers: { authorization: `Bearer ${e.token}`, "content-type": "application/octet-stream" }, body: cuerpo(a.bytes) }, s);
      return { estado: "procesando", contenedor: id, seguir: true };
    }
    const val = obj((await pedir("linkedin", `${LI}/videos?action=initializeUpload`, jsonInit(e.token, { initializeUploadRequest: { owner: autor, fileSizeBytes: a.bytes.length, uploadCaptions: false, uploadThumbnail: false } }, v), s)).j.value);
    const id = urn(val.video, "video"), partes = Array.isArray(val.uploadInstructions) ? val.uploadInstructions as Array<{ uploadUrl?: unknown; firstByte?: unknown; lastByte?: unknown }> : [];
    if (!id || !partes.length) return { estado: "error", error: "linkedin_sin_id" };
    const etags: string[] = [];
    for (const p of partes.slice(0, 40)) {
      const { r } = await pedir("linkedin", destinoSeguro(p.uploadUrl, ["linkedin.com"], "linkedin_sin_id"), { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: cuerpo(a.bytes.subarray(Number(p.firstByte) || 0, (Number(p.lastByte) || 0) + 1)) }, s);
      etags.push((r.headers.get("etag") ?? "").replace(/"/g, ""));
    }
    await pedir("linkedin", `${LI}/videos?action=finalizeUpload`, jsonInit(e.token, { finalizeUploadRequest: { video: id, uploadToken: typeof val.uploadToken === "string" ? val.uploadToken : "", uploadedPartIds: etags } }, v), s);
    return { estado: "procesando", contenedor: id };
  }
  if (e.tipo === "video") {
    const { j } = await pedir("linkedin", `${LI}/videos/${encodeURIComponent(e.d.contenedor)}`, auth(e.token, v), s);
    if (j.status === "PROCESSING_FAILED") return { estado: "error", error: "linkedin_proceso" };
    if (j.status !== "AVAILABLE") return vencio(e.d) ? { estado: "error", error: "linkedin_tiempo" } : { estado: "procesando", contenedor: e.d.contenedor };
  }
  const { r } = await pedir("linkedin", `${LI}/posts`, jsonInit(e.token, {
    author: autor, commentary: partesLinkedIn(e.texto), visibility: "PUBLIC", lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false,
    distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
    content: { media: { id: e.d.contenedor, ...(e.tipo === "video" ? { title: tituloDe(e.texto, 100, "Video") } : {}) } },
  }, v), s);
  const post = r.headers.get("x-restli-id");
  return post && /^urn:li:(share|ugcPost):\d{1,30}$/.test(post) ? { estado: "publicada", ref: post, url: `https://www.linkedin.com/feed/update/${post}/` } : { estado: "publicada", ref: "linkedin", url: null };
}

// ── Pinterest ───────────────────────────────────────────────────────────────
const PIN = "https://api.pinterest.com/v5";
const codigoPin = (j: Record<string, unknown>) => (typeof j.code === "number" ? j.code : undefined);

export async function tablerosPinterest(token: string): Promise<Array<{ id: string; nombre: string }>> {
  const { j } = await pedir("pinterest", `${PIN}/boards?page_size=100&privacy=PUBLIC`, auth(token), AbortSignal.timeout(15_000), codigoPin);
  return (Array.isArray(j.items) ? j.items as Array<Record<string, unknown>> : []).flatMap((b) => (typeof b.id === "string" && /^\d{1,30}$/.test(b.id) ? [{ id: b.id, nombre: String(b.name ?? "Tablero").replace(/[\u0000-\u001f]/g, " ").slice(0, 80) }] : []));
}

async function pinterest(e: Entrada, s: AbortSignal): Promise<Paso> {
  const crear = async (media_source: Record<string, unknown>): Promise<Paso> => {
    const tablero = e.d.tablero ?? (await tablerosPinterest(e.token))[0]?.id;
    if (!tablero) return { estado: "error", error: "pinterest_sin_tablero" };
    const { j } = await pedir("pinterest", `${PIN}/pins`, jsonInit(e.token, { board_id: tablero, title: tituloDe(e.texto, 100, ""), description: e.texto.slice(0, 800), media_source }), s, codigoPin);
    return typeof j.id === "string" && /^\d{1,30}$/.test(j.id) ? { estado: "publicada", ref: j.id, url: `https://www.pinterest.com/pin/${j.id}/` } : { estado: "error", error: "pinterest_sin_id" };
  };
  if (e.tipo === "imagen") return e.medio ? crear({ source_type: "image_url", url: e.medio }) : { estado: "error", error: "archivo" };
  if (!e.d.contenedor) {
    const a = await archivo(e.leer);
    const { j } = await pedir("pinterest", `${PIN}/media`, jsonInit(e.token, { media_type: "video" }), s, codigoPin);
    const id = typeof j.media_id === "string" && /^\d{1,30}$/.test(j.media_id) ? j.media_id : null;
    if (!id) return { estado: "error", error: "pinterest_sin_id" };
    const f = new FormData();
    for (const [k, v] of Object.entries(obj(j.upload_parameters))) if (typeof v === "string") f.set(k, v);
    f.set("file", new Blob([new Uint8Array(a.bytes)], { type: a.mime }), "video.mp4");
    // Es un formulario firmado de almacenamiento: no lleva nuestro token.
    await pedir("pinterest", destinoSeguro(j.upload_url, ["amazonaws.com", "pinterest.com"], "pinterest_sin_id"), { method: "POST", body: f }, s);
    return { estado: "procesando", contenedor: id };
  }
  const { j } = await pedir("pinterest", `${PIN}/media/${e.d.contenedor}`, auth(e.token), s, codigoPin);
  if (j.status === "failed") return { estado: "error", error: "pinterest_proceso" };
  if (j.status !== "succeeded") return vencio(e.d) ? { estado: "error", error: "pinterest_tiempo" } : { estado: "procesando", contenedor: e.d.contenedor };
  return crear({ source_type: "video_id", media_id: e.d.contenedor, cover_image_key_frame_time: 0 });
}

const PASOS = { youtube, tiktok, x, linkedin, pinterest } as const;
export const esOtraRed = (r: string): r is keyof typeof PASOS => r in PASOS;

/** Un paso de publicación. Nunca lanza. */
export async function pasoOtra(e: Entrada): Promise<Paso> {
  if (!esOtraRed(e.d.red)) return { estado: "error", error: "red_no_soportada" };
  try {
    return await PASOS[e.d.red](e, AbortSignal.timeout(TOPE_MS));
  } catch (err) {
    return { estado: "error", error: err instanceof Fallo ? err.message.slice(0, 60) : `${e.d.red}_red` };
  }
}
