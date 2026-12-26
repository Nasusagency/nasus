import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { procesarInteraccion, registrarTranscripcion } from "@/lib/crm/interacciones";

/**
 * Google Meet (Workspace de Nasus): al terminar una reunión, se baja su transcripción
 * (Meet REST API v2) y se liga al lead por el correo de los invitados del evento de
 * Calendar. Si hay un solo lead, se registra y Haiku la procesa; si no, queda en la
 * bandeja /admin/transcripciones. El refresh token vive solo en Supabase Vault.
 * Nunca en consola: ni correos, ni nombres, ni texto.
 */

export const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/meetings.space.readonly",
  "https://www.googleapis.com/auth/calendar.events.readonly",
];
const MEET = "https://meet.googleapis.com/v2";
const CALENDAR = "https://www.googleapis.com/calendar/v3";

function sitio(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
}

export function redirectUri(): string {
  return `${sitio()}/api/admin/google/callback`;
}

export function credenciales(): { id: string; secret: string } | null {
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID || process.env.GMAIL_CLIENT_ID;
  const secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || process.env.GMAIL_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

function secretoEstado(): string {
  const s = process.env.ADMIN_JWT_SECRET;
  if (!s) throw new Error("sin_secreto");
  return s;
}

/** state = nonce.firma; el nonce también va en una cookie httpOnly para atar el regreso al navegador. */
/** `para` distingue a qué conexión pertenece el regreso (las dos usan la misma dirección de regreso). */
export function nuevoEstado(para = "google-meet"): { nonce: string; state: string } {
  const nonce = randomBytes(16).toString("base64url");
  const firma = createHmac("sha256", secretoEstado()).update(`${para}:${nonce}`).digest("base64url");
  return { nonce, state: `${nonce}.${firma}` };
}

export function estadoValido(state: string | null, nonceCookie: string | undefined, para = "google-meet"): boolean {
  if (!state || !nonceCookie) return false;
  const [nonce, firma] = state.split(".");
  if (!nonce || !firma || nonce !== nonceCookie) return false;
  const esperado = createHmac("sha256", secretoEstado()).update(`${para}:${nonce}`).digest("base64url");
  const a = Buffer.from(firma), b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function urlConsentimiento(state: string): string | null {
  const c = credenciales();
  if (!c) return null;
  const q = new URLSearchParams({
    client_id: c.id, redirect_uri: redirectUri(), response_type: "code", scope: SCOPES.join(" "),
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

export async function canjearCodigo(code: string): Promise<boolean> {
  const c = credenciales();
  const db = createServiceClient();
  if (!c || !db) return false;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: c.id, client_secret: c.secret, redirect_uri: redirectUri(), grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res?.ok) { console.error(`[meet] canje_fallo ${res?.status ?? "red"}`); return false; }
  const data = await res.json().catch(() => ({})) as { refresh_token?: string };
  const refresh = data.refresh_token;
  if (!refresh) {
    console.error("[meet] canje_sin_token");
    return false;
  }
  const { error } = await db.rpc("google_meet_token_guardar", { token: refresh });
  if (error) { console.error(`[meet] vault_fallo code=${error.code}`); return false; }
  return true;
}

export async function conectado(): Promise<boolean> {
  const db = createServiceClient();
  if (!db) return false;
  const { data, error } = await db.rpc("google_meet_token_leer");
  return !error && typeof data === "string" && data.length > 0;
}

async function accessToken(): Promise<string> {
  const c = credenciales();
  const db = createServiceClient();
  if (!c || !db) throw new Error("meet_no_configurado");
  const { data: refresh, error } = await db.rpc("google_meet_token_leer");
  if (error || typeof refresh !== "string" || !refresh) throw new Error("meet_sin_conectar");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: c.id, client_secret: c.secret, refresh_token: refresh, grant_type: "refresh_token" }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`meet_auth_${res.status}`);
  const data = await res.json() as { access_token?: string };
  if (!data.access_token) throw new Error("meet_auth_sin_token");
  return data.access_token;
}

async function get<T>(token: string, url: string): Promise<T> {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`google_${res.status}`);
  return res.json() as Promise<T>;
}

/** Recorre todas las páginas de un list de Google (nextPageToken). */
async function todas<T>(token: string, base: string, campo: string, max = 20): Promise<T[]> {
  const out: T[] = [];
  let pageToken = "";
  for (let i = 0; i < max; i++) {
    const sep = base.includes("?") ? "&" : "?";
    const r = await get<Record<string, unknown>>(token, `${base}${sep}pageSize=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`);
    out.push(...((r[campo] as T[] | undefined) ?? []));
    pageToken = typeof r.nextPageToken === "string" ? r.nextPageToken : "";
    if (!pageToken) break;
  }
  return out;
}

interface ConferenceRecord { name: string; startTime: string; endTime?: string; space: string }
interface Transcript { name: string; state: string }
interface Entry { participant: string; text: string; startTime?: string }
interface Participant { name: string; signedinUser?: { displayName?: string }; anonymousUser?: { displayName?: string }; phoneUser?: { displayName?: string } }
interface CalendarEvent { summary?: string; hangoutLink?: string; conferenceData?: { conferenceId?: string }; attendees?: { email?: string; self?: boolean; resource?: boolean }[] }

/** Texto "Nombre: lo que dijo", juntando turnos seguidos del mismo hablante. */
export function armarTranscripcion(entries: Entry[], nombres: Map<string, string>): string {
  const lineas: string[] = [];
  let previo = "";
  for (const e of entries) {
    const quien = nombres.get(e.participant) || "Participante";
    const texto = (e.text || "").trim();
    if (!texto) continue;
    if (quien === previo && lineas.length) lineas[lineas.length - 1] += ` ${texto}`;
    else lineas.push(`${quien}: ${texto}`);
    previo = quien;
  }
  return lineas.join("\n");
}

/** Correos de los invitados (sin la cuenta de Nasus ni salas). */
export function correosInvitados(evento: CalendarEvent | null): string[] {
  return [...new Set((evento?.attendees ?? [])
    .filter(a => !a.self && !a.resource && a.email)
    .map(a => a.email!.trim().toLowerCase()))];
}

async function eventoDe(token: string, codigo: string, inicio: string, fin: string): Promise<CalendarEvent | null> {
  const q = new URLSearchParams({
    timeMin: new Date(new Date(inicio).getTime() - 12 * 3_600_000).toISOString(),
    timeMax: new Date(new Date(fin).getTime() + 2 * 3_600_000).toISOString(),
    singleEvents: "true", maxResults: "100",
  });
  const r = await get<{ items?: CalendarEvent[] }>(token, `${CALENDAR}/calendars/primary/events?${q}`);
  return (r.items ?? []).find(e => e.conferenceData?.conferenceId === codigo || e.hangoutLink?.endsWith(`/${codigo}`)) ?? null;
}

export interface ResultadoSync { revisadas: number; registradas: number; pendientes: number; sinTranscripcion: number }

/**
 * Revisa las reuniones que terminaron en las últimas `horas` y registra las que ya tienen
 * transcripción. Idempotente: cada conferenceRecord se procesa una sola vez.
 */
export async function sincronizarMeet(horas = 48): Promise<ResultadoSync> {
  const db = createServiceClient();
  if (!db) throw new Error("database_unavailable");
  const token = await accessToken();
  const desde = new Date(Date.now() - horas * 3_600_000).toISOString();
  const registros = await todas<ConferenceRecord>(token, `${MEET}/conferenceRecords?filter=${encodeURIComponent(`end_time>="${desde}"`)}`, "conferenceRecords", 5);
  const r: ResultadoSync = { revisadas: 0, registradas: 0, pendientes: 0, sinTranscripcion: 0 };

  for (const rec of registros) {
    if (!rec.endTime) continue;
    r.revisadas++;
    const ref = `meet:${rec.name}`;
    const [{ data: ya1 }, { data: ya2 }] = await Promise.all([
      db.from("crm_interacciones").select("id").eq("ref_externa", ref).maybeSingle(),
      db.from("crm_transcripciones").select("id").eq("ref_externa", ref).maybeSingle(),
    ]);
    if (ya1 || ya2) continue;

    const transcripts = await todas<Transcript>(token, `${MEET}/${rec.name}/transcripts`, "transcripts", 2);
    const listas = transcripts.filter(t => t.state === "ENDED" || t.state === "FILE_GENERATED");
    if (!listas.length) { r.sinTranscripcion++; continue; }

    const participantes = await todas<Participant>(token, `${MEET}/${rec.name}/participants`, "participants", 5);
    const nombres = new Map(participantes.map(p => [p.name, p.signedinUser?.displayName || p.anonymousUser?.displayName || p.phoneUser?.displayName || "Participante"]));
    const entries: Entry[] = [];
    for (const t of listas) entries.push(...await todas<Entry>(token, `${MEET}/${t.name}/entries`, "transcriptEntries", 50));
    const texto = armarTranscripcion(entries, nombres).slice(0, 150_000);
    if (texto.length < 60) { r.sinTranscripcion++; continue; }

    const space = await get<{ meetingCode?: string }>(token, `${MEET}/${rec.space}`).catch(() => ({ meetingCode: undefined }));
    const evento = space.meetingCode ? await eventoDe(token, space.meetingCode, rec.startTime, rec.endTime).catch(() => null) : null;
    const correos = correosInvitados(evento);
    const duracion = Math.max(0, Math.min(600, Math.round((new Date(rec.endTime).getTime() - new Date(rec.startTime).getTime()) / 60_000)));

    const { data: leads } = correos.length
      ? await db.from("whatsapp_leads").select("id").in("datos_estructurados->>email", correos).is("archived_at", null).limit(3)
      : { data: [] as { id: string }[] };

    if (leads?.length === 1) {
      const reg = await registrarTranscripcion({
        contactId: leads[0].id, tipo: "reunion", fuente: "google_meet", ref, texto,
        ocurrioAt: rec.startTime, duracionMin: duracion, medio: "meet",
      });
      if (reg.ok) { await procesarInteraccion(reg.data.id); r.registradas++; }
      continue;
    }

    const { data: pendiente, error } = await db.from("crm_transcripciones").insert({
      fuente: "google_meet", ref_externa: ref, titulo: evento?.summary?.slice(0, 300) ?? null,
      ocurrio_at: rec.startTime, duracion_min: duracion, correos, texto,
    }).select("id").single();
    if (error || !pendiente) { console.error(`[meet] bandeja_fallo code=${error?.code ?? "sin_fila"}`); continue; }
    r.pendientes++;
    const enlace = `${sitio()}/admin/transcripciones`;
    await avisarAdmin(`🤝 Terminó una reunión de Meet${evento?.summary ? ` («${evento.summary.slice(0, 80)}»)` : ""} y no supe a qué lead ligarla. Asígnala y la proceso:\n${enlace}`,
      { motivo: "Reunión sin asignar", contacto: evento?.summary?.slice(0, 60) || "Reunión de Meet", enlace });
  }
  return r;
}
