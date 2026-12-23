import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import {
  ESTADOS_ABIERTOS, TIMBRE_MAX_MS, cuerpoTranscripcion, sdpValido, siguienteEstado, type EstadoLlamada, type EventoLlamada,
} from "@/lib/whatsapp/llamadas-core";
import { GRAPH_VERSION_TP, textoLlamada, type LlamadasCliente } from "./whatsapp-propio";
import { descargarTranscripcion } from "@/lib/whatsapp/transcripcion";
import { analizaOpinion, analizarLlamada, transcribeLlamadas } from "./opinion-store";
import { cuentaDe, enlaceBandeja, leerToken } from "./whatsapp-propio-store";

/**
 * Llamadas por WhatsApp con el número del propio negocio (módulo «whatsapp_propio», Pro).
 * Mismo motor que las del 1602 (`lib/whatsapp/llamadas.ts`): señalización por Graph API con el token del negocio
 * (Vault) y webhook `calls`; el audio va por WebRTC entre el navegador de quien contesta y Meta. Aquí solo pasan
 * los SDP (se borran al cerrar). Con «Opinión de clientes» (Pro Max) y solo si el dueño lo enciende, Meta avisa en voz alta
 * y transcribe; el texto se analiza y no se guarda. Todo filtrado por espacio_id; nunca en consola números
 * ni SDP: solo códigos.
 */

export interface LlamadaNegocio {
  id: string; espacio_id: string; phone_number_id: string; call_id: string | null; contacto: string;
  direccion: "entrante" | "saliente"; estado: EstadoLlamada; sdp_oferta: string | null; sdp_respuesta: string | null;
  error: string | null; conectada_at: string | null; terminada_at: string | null; duracion_seg: number | null; created_at: string;
}
type Resultado<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

const COLS = "id,espacio_id,phone_number_id,call_id,contacto,direccion,estado,sdp_oferta,sdp_respuesta,error,conectada_at,terminada_at,duracion_seg,created_at";
const UUID = /^[0-9a-f-]{36}$/i;
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION_TP}`;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

/** Error de Meta → mensaje para el negocio. */
export function mensajeErrorNegocio(code: number | null): string {
  if (code === 138006) return "Este cliente no te ha dado permiso de llamada. Pídeselo con el botón «Pedir permiso».";
  if (code === 138037 || code === 138012 || code === 138005) return "Llegaste al límite de llamadas de Meta. Intenta más tarde.";
  if (code === 138000) return "Las llamadas no están activadas en tu número. Actívalas en «Tus cuentas».";
  if (code === 138001) return "Ese número no puede recibir llamadas de WhatsApp.";
  if (code === 138003) return "Ya hay una llamada en curso con este cliente.";
  if (code === 138013 || code === 138014) return "Meta tiene desactivadas por ahora las llamadas salientes de tu número.";
  return "Meta no aceptó la llamada. Intenta de nuevo en un momento.";
}

async function graph(pnid: string, token: string, ruta: string, body?: Record<string, unknown>): Promise<{ ok: boolean; json: Record<string, unknown>; code: number | null }> {
  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(pnid)}/${ruta}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json().catch(() => ({})) as Record<string, unknown>;
    const code = typeof (json.error as { code?: unknown } | undefined)?.code === "number" ? (json.error as { code: number }).code : null;
    if (!res.ok) console.error(`[asistente/llamadas] graph_${ruta}_fallo status=${res.status} code=${code ?? "?"}`);
    return { ok: res.ok, json, code };
  } catch {
    console.error(`[asistente/llamadas] graph_${ruta}_red`);
    return { ok: false, json: {}, code: null };
  }
}

/** Cuenta activa + token del negocio, o el motivo por el que no se puede llamar. */
async function credenciales(espacioId: string): Promise<{ pnid: string; token: string; activas: boolean } | { error: string; status: number }> {
  const c = await cuentaDe(espacioId);
  if (!c || c.estado !== "activa") return { error: "Primero conecta el WhatsApp de tu negocio.", status: 409 };
  const token = await leerToken(c.phone_number_id);
  if (!token) return { error: "Hay que reconectar tu WhatsApp.", status: 409 };
  const { data } = await db().from("asistente_wa_cuentas").select("llamadas_activas").eq("espacio_id", espacioId).maybeSingle();
  return { pnid: c.phone_number_id, token, activas: !!data?.llamadas_activas };
}

export async function llamadasActivas(espacioId: string): Promise<boolean> {
  const { data } = await db().from("asistente_wa_cuentas").select("llamadas_activas,estado").eq("espacio_id", espacioId).maybeSingle();
  return !!data?.llamadas_activas && data.estado === "activa";
}

/** Enciende las llamadas en el número del negocio (ajustes del número en Meta) y lo anota. */
export async function activarLlamadas(espacioId: string): Promise<Resultado<null>> {
  const cr = await credenciales(espacioId);
  if ("error" in cr) return { ok: false, status: cr.status, error: cr.error };
  const r = await graph(cr.pnid, cr.token, "settings", { calling: { status: "ENABLED", call_icon_visibility: "DEFAULT", callback_permission_status: "ENABLED" } });
  if (!r.ok) return { ok: false, status: 502, error: "Meta no dejó activar las llamadas en tu número. Te ayudamos por WhatsApp." };
  await db().from("asistente_wa_cuentas").update({ llamadas_activas: true, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId);
  return { ok: true, data: null };
}

export async function desactivarLlamadas(espacioId: string): Promise<Resultado<null>> {
  const cr = await credenciales(espacioId);
  if (!("error" in cr)) await graph(cr.pnid, cr.token, "settings", { calling: { status: "DISABLED" } });
  await db().from("asistente_wa_cuentas").update({ llamadas_activas: false, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId);
  return { ok: true, data: null };
}

async function actualizar(id: string, cambios: Record<string, unknown>): Promise<LlamadaNegocio | null> {
  const cerrada = typeof cambios.estado === "string" && !ESTADOS_ABIERTOS.includes(cambios.estado as EstadoLlamada);
  const { data } = await db().from("asistente_wa_llamadas")
    .update({ ...cambios, ...(cerrada ? { sdp_oferta: null, sdp_respuesta: null } : {}), updated_at: new Date().toISOString() })
    .eq("id", id).select(COLS).maybeSingle();
  const ll = data as LlamadaNegocio | null;
  if (ll && cerrada) await anotarEnBandeja(ll);
  return ll;
}

/** La llamada queda como una línea del hilo con ese cliente. */
async function anotarEnBandeja(ll: LlamadaNegocio): Promise<void> {
  const { error } = await db().from("asistente_wa_mensajes").insert({
    espacio_id: ll.espacio_id, contacto: ll.contacto, direccion: ll.direccion, tipo: "llamada",
    texto: textoLlamada(ll.direccion, ll.estado, ll.duracion_seg), wa_message_id: `call:${ll.id}`, enviado_por: ll.direccion === "saliente" ? "tablero" : null,
  });
  if (error && error.code !== "23505") console.error(`[asistente/llamadas] bandeja code=${error.code}`);
}

/** Cierra lo que quedó abierto sin que llegara el fin de Meta (navegador cerrado, evento perdido): borra los SDP. */
async function cerrarVencidas(espacioId: string): Promise<void> {
  const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const { data } = await db().from("asistente_wa_llamadas").select("id,direccion,estado").eq("espacio_id", espacioId)
    .in("estado", ESTADOS_ABIERTOS).lt("created_at", hace(5)).limit(10);
  for (const f of (data ?? []) as { id: string; direccion: string; estado: string }[]) {
    if (f.estado === "conectada") {
      const { data: c } = await db().from("asistente_wa_llamadas").select("created_at").eq("id", f.id).maybeSingle();
      if (!c || Date.parse(c.created_at as string) > Date.now() - 3 * 3_600_000) continue;
      await actualizar(f.id, { estado: "terminada", terminada_at: new Date().toISOString() });
    } else {
      await actualizar(f.id, { estado: f.direccion === "entrante" ? "perdida" : "fallida", terminada_at: new Date().toISOString(), ...(f.direccion === "saliente" ? { error: "sin_respuesta" } : {}) });
    }
  }
}

/** Solo clientes que ya le escribieron al negocio (las líneas de llamada no cuentan). */
async function esConocido(espacioId: string, contacto: string): Promise<boolean> {
  const { data } = await db().from("asistente_wa_mensajes").select("id").eq("espacio_id", espacioId).eq("contacto", contacto)
    .eq("direccion", "entrante").neq("tipo", "llamada").limit(1);
  return !!data?.length;
}

export async function obtener(espacioId: string, id: string): Promise<LlamadaNegocio | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db().from("asistente_wa_llamadas").select(COLS).eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  return data as LlamadaNegocio | null;
}

/** Transcripción de Meta: solo con el módulo vigente y encendida por el dueño. Si algo falla, la llamada sigue sin ella. */
async function transcripcion(espacioId: string): Promise<{ transcription?: ReturnType<typeof cuerpoTranscripcion> }> {
  try {
    if (!(await transcribeLlamadas(espacioId)) || !(await analizaOpinion(espacioId))) return {};
    const { data } = await db().from("asistente_espacios").select("nombre").eq("id", espacioId).maybeSingle();
    return { transcription: cuerpoTranscripcion(true, `mejorar la atención de ${String(data?.nombre ?? "este negocio").replace(/[\r\n<>]/g, " ").slice(0, 80)}`) };
  } catch { return {}; }
}

/** La transcripción se analiza y se olvida: solo queda la lectura (cómo quedó el cliente y de qué habló). */
async function leerTranscripcion(espacioId: string, pnid: string, ev: Extract<EventoLlamada, { tipo: "transcripcion" }>): Promise<void> {
  const [ll, enciende, vigente] = await Promise.all([porCallId(espacioId, ev.callId), transcribeLlamadas(espacioId), analizaOpinion(espacioId)]);
  if (!ll || !enciende || !vigente) return;
  const texto = await descargarTranscripcion(ev, await leerToken(pnid) ?? undefined, "Negocio");
  if (texto) await analizarLlamada(espacioId, { texto, ocurrio: ll.conectada_at ?? ll.created_at, cliente: ll.contacto, callId: ll.id });
}

/** Saliente: el navegador manda su oferta SDP; Meta responde por webhook. */
export async function iniciar(espacioId: string, contacto: string, sdp: unknown, miembroId: string | null): Promise<Resultado<LlamadaNegocio>> {
  if (!/^\d{8,15}$/.test(contacto) || !sdpValido(sdp)) return { ok: false, status: 400, error: "Datos inválidos." };
  const cr = await credenciales(espacioId);
  if ("error" in cr) return { ok: false, status: cr.status, error: cr.error };
  if (!cr.activas) return { ok: false, status: 409, error: "Activa las llamadas en «Tus cuentas»." };
  // Solo a clientes que ya le escribieron al negocio: no es un marcador abierto.
  if (!(await esConocido(espacioId, contacto))) return { ok: false, status: 403, error: "Solo puedes llamar a clientes que ya te escribieron." };
  await cerrarVencidas(espacioId);
  const { data: abierta } = await db().from("asistente_wa_llamadas").select("id").eq("espacio_id", espacioId)
    .eq("direccion", "saliente").in("estado", ESTADOS_ABIERTOS).limit(1);
  if (abierta?.length) return { ok: false, status: 409, error: "Ya hay una llamada abierta en tu número." };

  const { data: fila, error } = await db().from("asistente_wa_llamadas").insert({
    espacio_id: espacioId, phone_number_id: cr.pnid, contacto, direccion: "saliente", estado: "marcando", sdp_oferta: sdp,
    iniciada_por: miembroId && UUID.test(miembroId) ? miembroId : null,
  }).select(COLS).single();
  if (error?.code === "23505") return { ok: false, status: 409, error: "Ya hay una llamada abierta en tu número." };
  if (error || !fila) { console.error(`[asistente/llamadas] insert code=${error?.code ?? "sin_fila"}`); return { ok: false, status: 500, error: "No se pudo registrar la llamada." }; }

  const r = await graph(cr.pnid, cr.token, "calls", {
    messaging_product: "whatsapp", to: contacto, action: "connect",
    session: { sdp_type: "offer", sdp }, ...(await transcripcion(espacioId)), biz_opaque_callback_data: fila.id,
  });
  const callId = (r.json.calls as { id?: string }[] | undefined)?.[0]?.id;
  if (!r.ok || !callId) {
    await actualizar(fila.id, { estado: "fallida", error: r.code ? `meta_${r.code}` : "meta_sin_respuesta" });
    return { ok: false, status: 502, error: mensajeErrorNegocio(r.code) };
  }
  const lista = await actualizar(fila.id, { call_id: String(callId).slice(0, 200), sdp_oferta: null });
  return { ok: true, data: lista ?? fila as LlamadaNegocio };
}

/** Entrantes que siguen timbrando en el número del negocio. */
export async function pendientes(espacioId: string): Promise<{ id: string; contacto: string; nombre: string | null }[]> {
  await cerrarVencidas(espacioId);
  const { data } = await db().from("asistente_wa_llamadas").select("id,contacto").eq("espacio_id", espacioId)
    .eq("direccion", "entrante").eq("estado", "timbrando").gte("created_at", new Date(Date.now() - TIMBRE_MAX_MS).toISOString())
    .order("created_at", { ascending: false }).limit(3);
  const filas = (data ?? []) as { id: string; contacto: string }[];
  if (!filas.length) return [];
  const { data: nombres } = await db().from("asistente_wa_mensajes").select("contacto,nombre").eq("espacio_id", espacioId)
    .in("contacto", filas.map((f) => f.contacto)).not("nombre", "is", null).order("created_at", { ascending: false }).limit(20);
  const mapa = new Map<string, string>();
  for (const n of (nombres ?? []) as { contacto: string; nombre: string }[]) if (!mapa.has(n.contacto)) mapa.set(n.contacto, n.nombre);
  return filas.map((f) => ({ id: f.id, contacto: f.contacto, nombre: mapa.get(f.contacto) ?? null }));
}

/** Entrante: `preaceptar` arma el audio; `aceptar` (WebRTC ya conectado) empieza la llamada. */
export async function contestar(espacioId: string, id: string, paso: "preaceptar" | "aceptar", sdp: unknown): Promise<Resultado<LlamadaNegocio>> {
  const ll = await obtener(espacioId, id);
  if (!ll || ll.direccion !== "entrante" || !ll.call_id) return { ok: false, status: 404, error: "No encontré la llamada." };
  if (!ESTADOS_ABIERTOS.includes(ll.estado)) return { ok: false, status: 409, error: "La llamada ya terminó." };
  if (!sdpValido(sdp)) return { ok: false, status: 400, error: "Datos inválidos." };
  const token = await leerToken(ll.phone_number_id);
  if (!token) return { ok: false, status: 409, error: "Hay que reconectar tu WhatsApp." };
  const r = await graph(ll.phone_number_id, token, "calls", {
    messaging_product: "whatsapp", call_id: ll.call_id, action: paso === "preaceptar" ? "pre_accept" : "accept", session: { sdp_type: "answer", sdp },
    ...(paso === "aceptar" ? await transcripcion(espacioId) : {}),
  });
  if (!r.ok) {
    if (paso === "aceptar") await actualizar(id, { estado: "fallida", error: r.code ? `meta_${r.code}` : "meta_sin_respuesta" });
    return { ok: false, status: 502, error: mensajeErrorNegocio(r.code) };
  }
  const nueva = paso === "aceptar" ? await actualizar(id, { estado: "conectada", conectada_at: new Date().toISOString() }) : ll;
  return { ok: true, data: nueva ?? ll };
}

/** Rechaza una entrante o cuelga cualquiera abierta. */
export async function terminar(espacioId: string, id: string): Promise<Resultado<LlamadaNegocio>> {
  const ll = await obtener(espacioId, id);
  if (!ll) return { ok: false, status: 404, error: "No encontré la llamada." };
  if (!ESTADOS_ABIERTOS.includes(ll.estado)) return { ok: true, data: ll };
  const rechazar = ll.direccion === "entrante" && ll.estado === "timbrando";
  const token = await leerToken(ll.phone_number_id);
  if (ll.call_id && token) await graph(ll.phone_number_id, token, "calls", { messaging_product: "whatsapp", call_id: ll.call_id, action: rechazar ? "reject" : "terminate" });
  const fin = new Date();
  const nueva = await actualizar(id, {
    estado: rechazar ? "rechazada" : ll.conectada_at ? "terminada" : "perdida", terminada_at: fin.toISOString(),
    duracion_seg: ll.conectada_at ? Math.max(0, Math.round((fin.getTime() - Date.parse(ll.conectada_at)) / 1000)) : null,
  });
  return { ok: true, data: nueva ?? ll };
}

/** Mensaje de Meta para que el cliente acepte llamadas del negocio (solo dentro de las 24 h). */
export async function pedirPermiso(espacioId: string, contacto: string, negocio: string): Promise<Resultado<null>> {
  if (!/^\d{8,15}$/.test(contacto)) return { ok: false, status: 400, error: "Datos inválidos." };
  const cr = await credenciales(espacioId);
  if ("error" in cr) return { ok: false, status: cr.status, error: cr.error };
  if (!(await esConocido(espacioId, contacto))) return { ok: false, status: 403, error: "Solo puedes pedir permiso a clientes que ya te escribieron." };
  const r = await graph(cr.pnid, cr.token, "messages", {
    messaging_product: "whatsapp", recipient_type: "individual", to: contacto, type: "interactive",
    interactive: {
      type: "call_permission_request", action: { name: "call_permission_request" },
      body: { text: `¿Nos permites llamarte por WhatsApp? ${negocio.replace(/[\r\n]/g, " ").slice(0, 60)} te atiende más rápido así.`.slice(0, 1024) },
    },
  });
  if (r.ok || r.code === 138017) return { ok: true, data: null };
  if (r.code === 131047) return { ok: false, status: 409, error: "Pasaron más de 24 h desde su último mensaje: WhatsApp no deja pedir permiso hasta que te vuelva a escribir." };
  if (r.code === 138009) return { ok: false, status: 429, error: "Ya le pediste permiso hace poco (Meta permite uno al día)." };
  return { ok: false, status: 502, error: "Meta no envió la solicitud de permiso." };
}

// ─── Webhook ──────────────────────────────────────────────────────────────────

async function porCallId(espacioId: string, callId: string, intentos = 1): Promise<LlamadaNegocio | null> {
  for (let i = 0; i < intentos; i++) {
    const { data } = await db().from("asistente_wa_llamadas").select(COLS).eq("espacio_id", espacioId).eq("call_id", callId).maybeSingle();
    if (data) return data as LlamadaNegocio;
    if (i < intentos - 1) await new Promise((r) => setTimeout(r, 1500));
  }
  return null;
}

/** Llamada perdida: aviso al dueño por el 1602 (solo si habló con su asistente en las últimas 23 h). */
async function avisarPerdida(espacioId: string): Promise<void> {
  // Un aviso cada 30 min por negocio: la fila de la llamada ya está marcada, así que ella misma cuenta como 1.
  const { count } = await db().from("asistente_wa_llamadas").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId)
    .eq("direccion", "entrante").eq("estado", "perdida").gte("updated_at", new Date(Date.now() - 30 * 60_000).toISOString());
  if ((count ?? 0) > 1) return;
  const [{ data: esp }, { data: dueno }] = await Promise.all([
    db().from("asistente_espacios").select("token").eq("id", espacioId).single(),
    db().from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", espacioId).eq("rol", "dueno").maybeSingle(),
  ]);
  if (esp?.token && dueno?.numero && dueno.contexto_at && Date.now() - Date.parse(dueno.contexto_at) < 23 * 3_600_000) {
    await sendWhatsAppText(dueno.numero, `📞 Te llamaron a tu WhatsApp del negocio y nadie contestó.\nDevuélvela desde tu bandeja: ${enlaceBandeja(esp.token)}`).catch(() => null);
  }
}

async function aplicar(espacioId: string, pnid: string, ev: EventoLlamada): Promise<void> {
  if (ev.tipo === "transcripcion") return leerTranscripcion(espacioId, pnid, ev);
  if (ev.tipo === "connect" && ev.direccion === "entrante") {
    if (await porCallId(espacioId, ev.callId)) return;
    // Tope contra spam: máx. 5 llamadas entrantes por contacto cada hora (las demás ni se guardan).
    const { count } = await db().from("asistente_wa_llamadas").select("id", { count: "exact", head: true }).eq("espacio_id", espacioId)
      .eq("contacto", ev.numero).eq("direccion", "entrante").gte("created_at", new Date(Date.now() - 3_600_000).toISOString());
    if ((count ?? 0) >= 5) return;
    const { error } = await db().from("asistente_wa_llamadas").insert({
      espacio_id: espacioId, phone_number_id: pnid, call_id: ev.callId.slice(0, 200), contacto: ev.numero, direccion: "entrante", estado: "timbrando",
      sdp_oferta: ev.sdpTipo === "offer" ? ev.sdp : null,
    });
    if (error && error.code !== "23505") console.error(`[asistente/llamadas] entrante code=${error.code}`);
    return;
  }
  const ll = await porCallId(espacioId, ev.callId, ev.tipo === "connect" ? 4 : 2);
  if (!ll) return;
  if (ev.tipo === "connect") {
    if (ev.sdpTipo === "answer" && ev.sdp && ESTADOS_ABIERTOS.includes(ll.estado)) await actualizar(ll.id, { sdp_respuesta: ev.sdp, estado: ll.estado === "marcando" ? "timbrando" : ll.estado });
    return;
  }
  const estado = siguienteEstado(ll.estado, ev);
  const cambios: Record<string, unknown> = {};
  if (estado !== ll.estado) cambios.estado = estado;
  if (estado === "conectada" && !ll.conectada_at) cambios.conectada_at = new Date().toISOString();
  if (ev.tipo === "terminate") {
    cambios.terminada_at = ll.terminada_at ?? new Date().toISOString();
    if (ev.duracion != null) cambios.duracion_seg = Math.max(0, Math.round(ev.duracion));
  }
  if (Object.keys(cambios).length) await actualizar(ll.id, cambios);
  if (ev.tipo === "terminate" && ll.direccion === "entrante" && estado === "perdida" && ll.estado === "timbrando") await avisarPerdida(espacioId);
}

/** Eventos `calls` de números de negocios conectados. Para after(): nunca lanza. */
export async function procesarLlamadasNegocio(lotes: LlamadasCliente[]): Promise<void> {
  for (const lote of lotes) {
    try {
      const { data: c } = await db().from("asistente_wa_cuentas").select("espacio_id").eq("phone_number_id", lote.phoneNumberId).eq("estado", "activa").maybeSingle();
      if (!c) continue;
      for (const ev of lote.eventos) {
        try { await aplicar(c.espacio_id as string, lote.phoneNumberId, ev); }
        catch { console.error(`[asistente/llamadas] evento_${ev.tipo}_fallo`); }
      }
    } catch { console.error("[asistente/llamadas] lote_fallo"); }
  }
}
