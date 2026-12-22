import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { permitirUso } from "@/lib/seguridad/limites";
import { aE164, ESTADOS_ABIERTOS, siguienteEstado, twimlPuente, type EstadoTel } from "@/lib/telefono/twilio-core";
import { firmaTwilioValida } from "@/lib/telefono/twilio-firma";
import { enviarPlantillaAsistente, enviarTextoAsistente } from "./enviar";
import { destinoPermitido, elegirNumero, estadoEntrante, leerNumeros, TWIML_COLGAR, TWIML_SIN_RESPUESTA, twimlEntrante, type CredTwilio } from "./telefono";

/**
 * Llamadas por teléfono del negocio con SU cuenta de Twilio (migración 0095). El Auth Token vive solo en Vault.
 * Cada callback exige la firma de Twilio hecha con el token de ese negocio y nuestro HMAC de la dirección.
 * Nunca en consola: solo códigos.
 */
export const telefonoDisponible = () => process.env.ASISTENTE_TELEFONO === "true";

const db = () => { const c = createServiceClient(); if (!c) throw new Error("asistente_sin_base"); return c; };
const ahora = () => new Date().toISOString();
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const vault = (espacioId: string) => `${espacioId}:twilio:cuenta`;
const ID = /^[0-9a-f-]{36}$/i;
type R<T = object> = ({ ok: true } & T) | { ok: false; codigo: string };

export interface CuentaTel { account_sid: string; numero: string; numero_sid: string; desvio: string | null; estado: "conectada" | "con_error" }
export interface LlamadaTel { id: string; direccion: "saliente" | "entrante"; numero: string; nombre: string | null; estado: EstadoTel; duracion_seg: number | null; nota: string | null; created_at: string }

export async function cuentaTelDe(espacioId: string): Promise<CuentaTel | null> {
  const { data, error } = await db().from("asistente_tel_cuentas").select("account_sid,numero,numero_sid,desvio,estado").eq("espacio_id", espacioId).maybeSingle();
  if (error) throw new Error("tel_cuenta_lectura");
  return data as CuentaTel | null;
}
async function tokenDe(espacioId: string): Promise<string | null> {
  const { data, error } = await db().rpc("asistente_redes_token_leer", { clave: vault(espacioId) });
  if (error) throw new Error("tel_vault");
  return typeof data === "string" && data ? data : null;
}

async function twilio(cred: CredTwilio, metodo: "GET" | "POST", ruta: string, cuerpo?: URLSearchParams): Promise<{ ok: true; json: unknown } | { ok: false; codigo: string }> {
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cred.sid}${ruta}`, {
      method: metodo, body: cuerpo, signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Basic ${Buffer.from(`${cred.sid}:${cred.token}`).toString("base64")}`, ...(cuerpo ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    });
    const json = await r.json().catch(() => null) as { code?: number } | null;
    if (r.ok) return { ok: true, json };
    return { ok: false, codigo: r.status === 401 || r.status === 403 ? "twilio_credenciales" : `twilio_${json?.code ?? r.status}` };
  } catch { return { ok: false, codigo: "red" }; }
}

// ── Direcciones firmadas ────────────────────────────────────────────────────
const hmac = (t: string) => createHmac("sha256", process.env.ADMIN_JWT_SECRET ?? "").update(t).digest("hex").slice(0, 32);
const igual = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const urlEstado = (id: string, p: "admin" | "lead") => `${sitio()}/api/twilio/negocio/estado?id=${id}&p=${p}&t=${hmac(`tel-negocio-estado:${id}`)}`;
const urlEntrante = (espacioId: string) => `${sitio()}/api/twilio/negocio/entrante?e=${espacioId}&t=${hmac(`tel-negocio-entrante:${espacioId}`)}`;
export const tokenEstadoValido = (id: string, t: string) => !!process.env.ADMIN_JWT_SECRET && ID.test(id) && igual(t, hmac(`tel-negocio-estado:${id}`));
export const tokenEntranteValido = (e: string, t: string) => !!process.env.ADMIN_JWT_SECRET && ID.test(e) && igual(t, hmac(`tel-negocio-entrante:${e}`));

/** ¿Lo mandó Twilio desde la cuenta de ese negocio? Firma sobre la dirección pública exacta. */
async function firmado(espacioId: string, ruta: string, params: Record<string, string>, firma: string | null): Promise<CuentaTel | null> {
  const c = await cuentaTelDe(espacioId), token = c ? await tokenDe(espacioId) : null;
  return c && token && params.AccountSid === c.account_sid && firmaTwilioValida(`${sitio()}${ruta}`, params, token, firma) ? c : null;
}

// ── Conectar ────────────────────────────────────────────────────────────────

/** Comprueba la cuenta leyendo sus números y la guarda. Con varios números devuelve la lista para elegir. */
export async function conectarTelefono(espacioId: string, miembroId: string | null, cred: CredTwilio, pedido: string | null): Promise<R<{ numero: string }> | { ok: false; codigo: "elige_numero"; numeros: string[] }> {
  const r = await twilio(cred, "GET", "/IncomingPhoneNumbers.json?PageSize=50");
  if (!r.ok) return r;
  const lista = leerNumeros(r.json), n = elegirNumero(lista, pedido);
  if (!n.ok) return n.codigo === "elige_numero" ? { ok: false, codigo: "elige_numero", numeros: lista.filter((x) => x.voz).map((x) => x.numero) } : { ok: false, codigo: n.codigo };
  const anterior = await cuentaTelDe(espacioId);
  if (anterior?.desvio && (anterior.numero_sid !== n.numero.sid)) await quitarDesvio(espacioId, anterior).catch(() => undefined);
  // Primero la fila (si se borra en medio, el trigger se lleva el secreto) y luego Vault.
  const { error } = await db().from("asistente_tel_cuentas").upsert({
    espacio_id: espacioId, account_sid: cred.sid, numero: n.numero.numero, numero_sid: n.numero.sid, conectado_por: miembroId, estado: "conectada", error: null, updated_at: ahora(),
    ...(anterior && anterior.numero_sid !== n.numero.sid ? { desvio: null } : {}),
  });
  if (error) throw new Error("tel_cuenta_guardar");
  const v = await db().rpc("asistente_redes_token_guardar", { clave: vault(espacioId), token: cred.token });
  if (v.error) throw new Error("tel_vault");
  return { ok: true, numero: n.numero.numero };
}

/** Quita nuestra dirección del número; si el negocio ya puso otra, no se toca. */
async function quitarDesvio(espacioId: string, c: CuentaTel): Promise<void> {
  const token = await tokenDe(espacioId);
  if (!token) return;
  const cred = { sid: c.account_sid, token }, n = await twilio(cred, "GET", `/IncomingPhoneNumbers/${c.numero_sid}.json`);
  const url = n.ok ? (n.json as { voice_url?: string } | null)?.voice_url : null;
  if (url && url.startsWith(`${sitio()}/api/twilio/negocio/`)) await twilio(cred, "POST", `/IncomingPhoneNumbers/${c.numero_sid}.json`, new URLSearchParams({ VoiceUrl: "" }));
}

/** Recibir llamadas: el número de Twilio suena en `celular`. Null = dejar de recibirlas aquí. */
export async function cambiarDesvio(espacioId: string, celular: string | null): Promise<R> {
  const c = await cuentaTelDe(espacioId);
  if (!c) return { ok: false, codigo: "sin_cuenta" };
  if (celular === null) await quitarDesvio(espacioId, c);
  else {
    if (celular === c.numero) return { ok: false, codigo: "desvio_igual" };
    const token = await tokenDe(espacioId);
    if (!token) return { ok: false, codigo: "twilio_credenciales" };
    const r = await twilio({ sid: c.account_sid, token }, "POST", `/IncomingPhoneNumbers/${c.numero_sid}.json`, new URLSearchParams({ VoiceUrl: urlEntrante(espacioId), VoiceMethod: "POST" }));
    if (!r.ok) return r;
  }
  const { error } = await db().from("asistente_tel_cuentas").update({ desvio: celular, updated_at: ahora() }).eq("espacio_id", espacioId);
  if (error) throw new Error("tel_cuenta_guardar");
  return { ok: true };
}

export async function desconectarTelefono(espacioId: string): Promise<void> {
  const c = await cuentaTelDe(espacioId);
  if (c?.desvio) await quitarDesvio(espacioId, c).catch(() => undefined);
  const { error } = await db().from("asistente_tel_cuentas").delete().eq("espacio_id", espacioId);
  if (error) throw new Error("tel_cuenta_guardar");
}

// ── Llamar ──────────────────────────────────────────────────────────────────

/** Suena primero `celular` (quien llama) y al contestar se marca al cliente con el número del negocio. */
export async function llamarCliente(espacioId: string, miembroId: string | null, celular: string | null, destinoCrudo: unknown, nombre: string | null): Promise<R<{ id: string }>> {
  const destino = destinoPermitido(destinoCrudo), mio = aE164(celular);
  if (!destino) return { ok: false, codigo: "destino_invalido" };
  if (!mio) return { ok: false, codigo: "sin_celular" };
  const c = await cuentaTelDe(espacioId), token = c ? await tokenDe(espacioId) : null;
  if (!c || !token) return { ok: false, codigo: "sin_cuenta" };
  const abiertas = await db().from("asistente_tel_llamadas").select("id").eq("espacio_id", espacioId).eq("direccion", "saliente").in("estado", ESTADOS_ABIERTOS).gte("created_at", new Date(Date.now() - 65 * 60_000).toISOString()).limit(5);
  if (abiertas.error) throw new Error("tel_llamadas_lectura");
  if ((abiertas.data ?? []).length >= 3) return { ok: false, codigo: "en_curso" };
  if (!(await permitirUso("asistente-telefono", espacioId, 100, 86_400_000))) return { ok: false, codigo: "limite" };
  const ins = await db().from("asistente_tel_llamadas").insert({ espacio_id: espacioId, miembro_id: miembroId, numero: destino, nombre: nombre?.replace(/\s+/g, " ").trim().slice(0, 120) || null }).select("id").single();
  if (ins.error || !ins.data) throw new Error("tel_llamada_guardar");
  const id = ins.data.id as string;
  const cuerpo = new URLSearchParams({ To: mio, From: c.numero, Twiml: twimlPuente(destino, c.numero, urlEstado(id, "lead")), StatusCallback: urlEstado(id, "admin"), StatusCallbackMethod: "POST", Timeout: "25", TimeLimit: "3600" });
  for (const ev of ["initiated", "ringing", "answered", "completed"]) cuerpo.append("StatusCallbackEvent", ev);
  const r = await twilio({ sid: c.account_sid, token }, "POST", "/Calls.json", cuerpo);
  const sid = r.ok ? (r.json as { sid?: string } | null)?.sid : null;
  if (!r.ok || !sid) {
    const codigo = r.ok ? "red" : r.codigo;
    console.error(`[asistente/telefono] ${codigo}`);
    await db().from("asistente_tel_llamadas").update({ estado: "fallida", error: codigo.slice(0, 60), updated_at: ahora() }).eq("id", id);
    if (codigo === "twilio_credenciales") await db().from("asistente_tel_cuentas").update({ estado: "con_error", error: codigo, updated_at: ahora() }).eq("espacio_id", espacioId);
    return { ok: false, codigo };
  }
  await db().from("asistente_tel_llamadas").update({ call_sid: sid }).eq("id", id);
  await db().from("asistente_tel_llamadas").update({ estado: "llamando_a_ti", updated_at: ahora() }).eq("id", id).eq("estado", "iniciando");
  return { ok: true, id };
}

export async function llamadaDe(espacioId: string, id: string): Promise<LlamadaTel | null> {
  if (!ID.test(id)) return null;
  const { data } = await db().from("asistente_tel_llamadas").select("id,direccion,numero,nombre,estado,duracion_seg,nota,created_at").eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  return data as LlamadaTel | null;
}
export async function listarLlamadas(espacioId: string, limite = 100): Promise<LlamadaTel[]> {
  const { data, error } = await db().from("asistente_tel_llamadas").select("id,direccion,numero,nombre,estado,duracion_seg,nota,created_at").eq("espacio_id", espacioId).order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error("tel_llamadas_lectura");
  return (data ?? []) as LlamadaTel[];
}
export async function anotarLlamada(espacioId: string, id: string, nota: string): Promise<boolean> {
  const { data, error } = await db().from("asistente_tel_llamadas").update({ nota: nota.trim().slice(0, 500) || null }).eq("espacio_id", espacioId).eq("id", id).select("id");
  if (error) throw new Error("tel_llamada_guardar");
  return !!data?.length;
}
export async function colgarLlamada(espacioId: string, id: string): Promise<boolean> {
  if (!ID.test(id)) return false;
  const { data } = await db().from("asistente_tel_llamadas").select("call_sid,estado").eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  const c = await cuentaTelDe(espacioId), token = c ? await tokenDe(espacioId) : null;
  if (!data?.call_sid || !ESTADOS_ABIERTOS.includes(data.estado as EstadoTel) || !c || !token) return false;
  return (await twilio({ sid: c.account_sid, token }, "POST", `/Calls/${data.call_sid}.json`, new URLSearchParams({ Status: "completed" }))).ok;
}

// ── Avisos de Twilio ────────────────────────────────────────────────────────

/** Avance de una saliente. Falso si la firma no es de Twilio para ese negocio. */
export async function aplicarEstado(id: string, pierna: "admin" | "lead", ruta: string, p: Record<string, string>, firma: string | null): Promise<boolean> {
  const { data } = await db().from("asistente_tel_llamadas").select("id,espacio_id,estado,call_sid").eq("id", id).maybeSingle();
  if (!data || !(await firmado(data.espacio_id as string, ruta, p, firma))) return false;
  if (pierna === "admin" && data.call_sid && p.CallSid && p.CallSid !== data.call_sid) return true;
  let estado = data.estado as EstadoTel;
  const dur = pierna === "lead" && /^\d+$/.test(p.CallDuration ?? "") ? Number(p.CallDuration) : null;
  // Los avisos llegan casi juntos: si otro cambió el estado, se vuelve a leer y se aplica encima.
  for (let i = 0; i < 3; i++) {
    const nuevo = siguienteEstado(estado, pierna, p.CallStatus ?? "", p.DialCallStatus);
    if (nuevo === estado && dur == null) return true;
    const u = await db().from("asistente_tel_llamadas").update({ estado: nuevo, ...(dur != null ? { duracion_seg: dur } : {}), updated_at: ahora() }).eq("id", id).eq("estado", estado).select("id");
    if (u.error) throw new Error("tel_llamada_guardar");
    if (u.data?.length) return true;
    const otra = await db().from("asistente_tel_llamadas").select("estado").eq("id", id).maybeSingle();
    if (!otra.data) return true;
    estado = otra.data.estado as EstadoTel;
  }
  return true;
}

/** Llaman al número del negocio (o terminó de sonar, si trae `fin`): devuelve el TwiML, o null si no viene de Twilio. */
export async function atenderEntrante(espacioId: string, ruta: string, p: Record<string, string>, firma: string | null, fin: boolean): Promise<string | null> {
  const c = await firmado(espacioId, ruta, p, firma);
  if (!c) return null;
  const callSid = /^CA[0-9a-f]{32}$/.test(p.CallSid ?? "") ? p.CallSid : null;
  if (!fin) {
    if (!c.desvio) return TWIML_SIN_RESPUESTA;
    await db().from("asistente_tel_llamadas").upsert({ espacio_id: espacioId, direccion: "entrante", numero: aE164(p.From) ?? "oculto", call_sid: callSid, estado: "conectando" }, { onConflict: "call_sid", ignoreDuplicates: true });
    return twimlEntrante(c.desvio, `${urlEntrante(espacioId)}&fin=1`);
  }
  const estado = estadoEntrante(p.DialCallStatus);
  const dur = /^\d+$/.test(p.DialCallDuration ?? "") ? Number(p.DialCallDuration) : null;
  if (callSid) {
    const u = await db().from("asistente_tel_llamadas").update({ estado, duracion_seg: dur, updated_at: ahora() }).eq("espacio_id", espacioId).eq("call_sid", callSid).eq("estado", "conectando").select("id");
    if (estado !== "terminada" && u.data?.length) await avisarPerdida(espacioId);
  }
  return estado === "terminada" ? TWIML_COLGAR : TWIML_SIN_RESPUESTA;
}

/** Llamada perdida: un aviso cada 30 min, sin el número (está en el tablero). Nunca lanza. */
async function avisarPerdida(espacioId: string): Promise<void> {
  try {
    if (!(await permitirUso("asistente-telefono-perdida", espacioId, 1, 30 * 60_000))) return;
    const { data } = await db().from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").limit(3);
    for (const m of (data ?? []) as Array<{ numero: string; contexto_at: string | null }>) {
      if (m.contexto_at && Date.now() - Date.parse(m.contexto_at) < 23 * 3_600_000) await enviarTextoAsistente(m.numero, "📞 Llamada perdida en el número de tu negocio. Escribe TABLERO y mira «Llamadas» para devolverla.");
      else await enviarPlantillaAsistente(m.numero, process.env.ASISTENTE_RECORDATORIO_TEMPLATE || "asistente_recordatorio", "es_MX", ["Tienes una llamada perdida en el número de tu negocio, escribe TABLERO para verla"]);
    }
  } catch (err) { console.error("[asistente/telefono] aviso", err instanceof Error ? err.message : "error"); }
}
