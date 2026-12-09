import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { buildLookupCandidates } from "@/lib/whatsapp/qa-reset-candidates";
import { procesarInteraccion, registrarTranscripcion } from "@/lib/crm/interacciones";
import {
  cuerpoTranscripcion, enmascarar, mensajeErrorMeta, sdpValido, siguienteEstado, textoTranscripcion,
  ESTADOS_ABIERTOS, TIMBRE_MAX_MS, type EventoLlamada, type Llamada,
} from "./llamadas-core";

/**
 * Llamadas por WhatsApp desde el 1602 (Calling API de Meta, señalización por Graph API +
 * webhook `calls`). El audio va por WebRTC entre el navegador del admin y Meta; aquí solo
 * se intercambian los SDP. Meta transcribe (aviso hablado al inicio) y manda el documento
 * por webhook: se registra en crm_interacciones y Haiku actualiza el lead.
 * Nunca en consola: número, SDP ni texto. Solo códigos.
 */

const COLUMNAS = "id,call_id,contact_id,numero,direccion,estado,sdp_oferta,sdp_respuesta,transcribir,error,conectada_at,terminada_at,duracion_seg,interaccion_id,created_at";
const UUID = /^[0-9a-f-]{36}$/i;

type Resultado<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("database_unavailable");
  return c;
}

function sitio(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
}

function graphBase(): string | null {
  const token = process.env.WHATSAPP_TOKEN;
  const phone = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phone) return null;
  return `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/${encodeURIComponent(phone)}`;
}

async function graph(ruta: "calls" | "messages", body: Record<string, unknown>): Promise<{ ok: boolean; json: Record<string, unknown>; code: number | null }> {
  const base = graphBase();
  if (!base) return { ok: false, json: {}, code: null };
  try {
    const res = await fetch(`${base}/${ruta}`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...body }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = await res.json().catch(() => ({})) as Record<string, unknown>;
    const err = json.error as { code?: number } | undefined;
    const code = typeof err?.code === "number" ? err.code : null;
    if (!res.ok) console.error(`[llamadas] graph_${ruta}_fallo status=${res.status} code=${code ?? "?"}`);
    return { ok: res.ok, json, code };
  } catch {
    console.error(`[llamadas] graph_${ruta}_red`);
    return { ok: false, json: {}, code: null };
  }
}

async function actualizar(id: string, cambios: Record<string, unknown>): Promise<Llamada | null> {
  const cerrada = typeof cambios.estado === "string" && !ESTADOS_ABIERTOS.includes(cambios.estado as Llamada["estado"]);
  const { data } = await db().from("whatsapp_llamadas")
    .update({ ...cambios, ...(cerrada ? { sdp_oferta: null, sdp_respuesta: null } : {}), updated_at: new Date().toISOString() })
    .eq("id", id).select(COLUMNAS).maybeSingle();
  return data as Llamada | null;
}

async function leadPorNumero(numero: string): Promise<{ id: string; nombre: string | null } | null> {
  const { data } = await db().from("whatsapp_leads").select("id,nombre_contacto")
    .in("numero", buildLookupCandidates(numero)).is("archived_at", null)
    .order("updated_at", { ascending: false }).limit(1);
  const l = data?.[0];
  return l ? { id: l.id as string, nombre: (l.nombre_contacto as string | null) ?? null } : null;
}

export async function obtenerLlamada(id: string): Promise<Llamada | null> {
  if (!UUID.test(id)) return null;
  const { data } = await db().from("whatsapp_llamadas").select(COLUMNAS).eq("id", id).maybeSingle();
  return data as Llamada | null;
}

/** Llamada saliente: el navegador manda su oferta SDP; Meta contesta por webhook. */
export async function iniciarLlamada(input: { contactId: string; sdp: unknown; transcribir: boolean }): Promise<Resultado<Llamada>> {
  if (!UUID.test(input.contactId) || !sdpValido(input.sdp)) return { ok: false, status: 400, error: "Datos inválidos." };
  if (!graphBase()) return { ok: false, status: 503, error: "WhatsApp no está configurado." };
  const c = db();
  const { data: lead } = await c.from("whatsapp_leads").select("numero").eq("id", input.contactId).maybeSingle();
  const numero = typeof lead?.numero === "string" && /^\d{8,15}$/.test(lead.numero) ? lead.numero : null;
  if (!numero) return { ok: false, status: 400, error: "El contacto no tiene WhatsApp." };

  const { data: abierta } = await c.from("whatsapp_llamadas").select("id")
    .in("estado", ESTADOS_ABIERTOS).gte("created_at", new Date(Date.now() - 2 * 3600_000).toISOString()).eq("numero", numero).limit(1);
  if (abierta?.length) return { ok: false, status: 409, error: "Ya hay una llamada abierta con este contacto." };

  const { data: fila, error } = await c.from("whatsapp_llamadas").insert({
    contact_id: input.contactId, numero, direccion: "saliente", estado: "marcando", sdp_oferta: input.sdp, transcribir: input.transcribir,
  }).select(COLUMNAS).single();
  if (error || !fila) {
    console.error(`[llamadas] insert_fallo code=${error?.code ?? "sin_fila"}`);
    return { ok: false, status: 500, error: "No se pudo registrar la llamada." };
  }

  const r = await graph("calls", {
    to: numero, action: "connect",
    session: { sdp_type: "offer", sdp: input.sdp },
    transcription: cuerpoTranscripcion(input.transcribir),
    biz_opaque_callback_data: fila.id,
  });
  const callId = (r.json.calls as { id?: string }[] | undefined)?.[0]?.id;
  if (!r.ok || !callId) {
    await actualizar(fila.id, { estado: "fallida", error: r.code ? `meta_${r.code}` : "meta_sin_respuesta" });
    return { ok: false, status: 502, error: mensajeErrorMeta(r.code) };
  }
  const lista = await actualizar(fila.id, { call_id: callId, sdp_oferta: null });
  return { ok: true, data: lista ?? fila as Llamada };
}

/** Entrantes que siguen timbrando (para el aviso en el panel). */
export async function entrantesPendientes(): Promise<(Pick<Llamada, "id" | "contact_id" | "created_at"> & { quien: string })[]> {
  const { data } = await db().from("whatsapp_llamadas").select("id,contact_id,numero,created_at")
    .eq("direccion", "entrante").eq("estado", "timbrando")
    .gte("created_at", new Date(Date.now() - TIMBRE_MAX_MS).toISOString())
    .order("created_at", { ascending: false }).limit(3);
  const filas = data ?? [];
  const ids = filas.map(f => f.contact_id).filter((x): x is string => !!x);
  const { data: leads } = ids.length
    ? await db().from("whatsapp_leads").select("id,nombre_contacto,nombre_empresa").in("id", ids)
    : { data: [] as { id: string; nombre_contacto: string | null; nombre_empresa: string | null }[] };
  const nombres = new Map((leads ?? []).map(l => [l.id, [l.nombre_contacto, l.nombre_empresa].filter(Boolean).join(" · ")]));
  return filas.map(f => ({ id: f.id, contact_id: f.contact_id, created_at: f.created_at, quien: (f.contact_id && nombres.get(f.contact_id)) || enmascarar(f.numero) }));
}

/**
 * Entrante: el navegador manda su respuesta SDP. `pre_accept` arma el canal de audio;
 * `accept` (cuando WebRTC ya conectó) empieza la llamada y, si aplica, la transcripción.
 */
export async function contestarLlamada(id: string, paso: "preaceptar" | "aceptar", sdp: unknown, transcribir: boolean): Promise<Resultado<Llamada>> {
  const ll = await obtenerLlamada(id);
  if (!ll || ll.direccion !== "entrante" || !ll.call_id) return { ok: false, status: 404, error: "No encontré la llamada." };
  if (!ESTADOS_ABIERTOS.includes(ll.estado)) return { ok: false, status: 409, error: "La llamada ya terminó." };
  if (!sdpValido(sdp)) return { ok: false, status: 400, error: "Datos inválidos." };
  const r = await graph("calls", {
    call_id: ll.call_id, action: paso === "preaceptar" ? "pre_accept" : "accept",
    session: { sdp_type: "answer", sdp },
    ...(paso === "aceptar" ? { transcription: cuerpoTranscripcion(transcribir) } : {}),
  });
  if (!r.ok) {
    if (paso === "aceptar") await actualizar(id, { estado: "fallida", error: r.code ? `meta_${r.code}` : "meta_sin_respuesta" });
    return { ok: false, status: 502, error: mensajeErrorMeta(r.code) };
  }
  const nueva = paso === "aceptar"
    ? await actualizar(id, { estado: "conectada", conectada_at: new Date().toISOString(), transcribir })
    : ll;
  return { ok: true, data: nueva ?? ll };
}

/** Rechaza una entrante o cuelga cualquiera abierta. */
export async function terminarLlamada(id: string): Promise<Resultado<Llamada>> {
  const ll = await obtenerLlamada(id);
  if (!ll) return { ok: false, status: 404, error: "No encontré la llamada." };
  if (!ESTADOS_ABIERTOS.includes(ll.estado)) return { ok: true, data: ll };
  const rechazar = ll.direccion === "entrante" && ll.estado === "timbrando";
  if (ll.call_id) await graph("calls", { call_id: ll.call_id, action: rechazar ? "reject" : "terminate" });
  const fin = new Date();
  const estado = rechazar ? "rechazada" : ll.conectada_at ? "terminada" : "perdida";
  const nueva = await actualizar(id, {
    estado, terminada_at: fin.toISOString(),
    duracion_seg: ll.conectada_at ? Math.max(0, Math.round((fin.getTime() - new Date(ll.conectada_at).getTime()) / 1000)) : null,
  });
  return { ok: true, data: nueva ?? ll };
}

/** Mensaje interactivo de Meta para que el contacto acepte llamadas (solo dentro de las 24 h). */
export async function pedirPermisoLlamada(contactId: string): Promise<Resultado<null>> {
  if (!UUID.test(contactId)) return { ok: false, status: 400, error: "Datos inválidos." };
  const { data: lead } = await db().from("whatsapp_leads").select("numero").eq("id", contactId).maybeSingle();
  const numero = typeof lead?.numero === "string" && /^\d{8,15}$/.test(lead.numero) ? lead.numero : null;
  if (!numero) return { ok: false, status: 400, error: "El contacto no tiene WhatsApp." };
  const r = await graph("messages", {
    recipient_type: "individual", to: numero, type: "interactive",
    interactive: {
      type: "call_permission_request", action: { name: "call_permission_request" },
      body: { text: "¿Nos permites llamarte por WhatsApp para platicar tu proyecto? Es más rápido que por mensajes." },
    },
  });
  if (r.ok) return { ok: true, data: null };
  if (r.code === 138017) return { ok: true, data: null };
  if (r.code === 131047) return { ok: false, status: 409, error: "Pasaron más de 24 h desde su último mensaje: WhatsApp no deja pedir permiso sin plantilla." };
  if (r.code === 138009) return { ok: false, status: 429, error: "Ya le pediste permiso hace poco (Meta limita a 1 por día)." };
  return { ok: false, status: 502, error: "Meta no envió la solicitud de permiso." };
}

// ─── Webhook ──────────────────────────────────────────────────────────────────

async function porCallId(callId: string, intentos = 1): Promise<Llamada | null> {
  for (let i = 0; i < intentos; i++) {
    const { data } = await db().from("whatsapp_llamadas").select(COLUMNAS).eq("call_id", callId).maybeSingle();
    if (data) return data as Llamada;
    // La saliente guarda su call_id después de que Meta responde: el webhook puede llegar antes.
    if (i < intentos - 1) await new Promise(r => setTimeout(r, 1500));
  }
  return null;
}

async function descargarTranscripcion(ev: Extract<EventoLlamada, { tipo: "transcripcion" }>): Promise<string | null> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return null;
  const auth = { authorization: `Bearer ${token}` };
  const bajar = async (url: string) => {
    const res = await fetch(url, { headers: auth, signal: AbortSignal.timeout(20_000) });
    return res.ok ? await res.json().catch(() => null) : null;
  };
  try {
    let doc = ev.url && /^https:\/\/[a-z0-9.-]+\.(fbsbx|facebook|whatsapp)\.(com|net)\//i.test(ev.url) ? await bajar(ev.url) : null;
    if (!doc && ev.documentoId) {
      const meta = await fetch(`https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/${encodeURIComponent(ev.documentoId)}`, { headers: auth, signal: AbortSignal.timeout(15_000) });
      const url = meta.ok ? ((await meta.json().catch(() => ({}))) as { url?: string }).url : undefined;
      if (url) doc = await bajar(url);
    }
    if (!doc) { console.error("[llamadas] transcripcion_descarga_fallo"); return null; }
    return textoTranscripcion(doc).slice(0, 150_000);
  } catch {
    console.error("[llamadas] transcripcion_descarga_red");
    return null;
  }
}

async function guardarTranscripcion(ev: Extract<EventoLlamada, { tipo: "transcripcion" }>): Promise<void> {
  const ll = await porCallId(ev.callId);
  const numero = ll?.numero ?? ev.numero;
  const texto = await descargarTranscripcion(ev);
  if (!texto) return;
  const contactId = ll?.contact_id ?? (numero ? (await leadPorNumero(numero))?.id ?? null : null);
  const ref = `wa_call:${ev.callId}`;
  const ocurrio = ll?.conectada_at ?? ll?.created_at ?? new Date().toISOString();
  const duracionMin = ll?.duracion_seg != null ? Math.min(600, Math.round(ll.duracion_seg / 60)) : null;

  if (contactId) {
    const reg = await registrarTranscripcion({ contactId, tipo: "llamada", fuente: "whatsapp_llamada", ref, texto, ocurrioAt: ocurrio, duracionMin, medio: "whatsapp" });
    if (!reg.ok) return;
    if (ll) await actualizar(ll.id, { interaccion_id: reg.data.id });
    await procesarInteraccion(reg.data.id);
    return;
  }
  // Sin lead (número que nunca escribió): a la bandeja para asignarla a mano.
  const { error } = await db().from("crm_transcripciones").insert({
    fuente: "whatsapp_llamada", ref_externa: ref, titulo: `Llamada de WhatsApp ${numero ? enmascarar(numero) : ""}`.trim(),
    ocurrio_at: ocurrio, duracion_min: duracionMin, correos: [], texto,
  });
  if (error) { if (error.code !== "23505") console.error(`[llamadas] bandeja_fallo code=${error.code}`); return; }
  const enlace = `${sitio()}/admin/transcripciones`;
  await avisarAdmin(`📞 Terminó una llamada de WhatsApp y no supe a qué lead ligarla. Asígnala y la proceso:\n${enlace}`,
    { motivo: "Llamada sin asignar", contacto: numero ? enmascarar(numero) : "Llamada de WhatsApp", enlace });
}

async function aplicarEvento(ev: EventoLlamada): Promise<void> {
  if (ev.tipo === "transcripcion") return guardarTranscripcion(ev);

  if (ev.tipo === "connect" && ev.direccion === "entrante") {
    const previa = await porCallId(ev.callId);
    if (previa) return;
    const lead = await leadPorNumero(ev.numero);
    const { error } = await db().from("whatsapp_llamadas").insert({
      call_id: ev.callId, contact_id: lead?.id ?? null, numero: ev.numero, direccion: "entrante", estado: "timbrando",
      sdp_oferta: ev.sdpTipo === "offer" ? ev.sdp : null,
    });
    if (error && error.code !== "23505") console.error(`[llamadas] entrante_fallo code=${error.code}`);
    return;
  }

  const ll = await porCallId(ev.callId, ev.tipo === "connect" ? 4 : 2);
  if (!ll) return;
  if (ev.tipo === "connect") {
    // Saliente: Meta manda la respuesta SDP que el navegador aplica.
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
    if (ev.inicio && !ll.conectada_at) cambios.conectada_at = new Date(ev.inicio * 1000).toISOString();
  }
  if (Object.keys(cambios).length) await actualizar(ll.id, cambios);

  if (ev.tipo === "terminate" && ll.direccion === "entrante" && estado === "perdida" && ll.estado === "timbrando") {
    const lead = ll.contact_id ? await db().from("whatsapp_leads").select("nombre_contacto").eq("id", ll.contact_id).maybeSingle() : null;
    const quien = (lead?.data?.nombre_contacto as string | undefined) || enmascarar(ll.numero);
    const enlace = ll.contact_id ? `${sitio()}/admin/leads/${ll.contact_id}` : `${sitio()}/admin/whatsapp`;
    await avisarAdmin(`📞 Llamada perdida de ${quien} por WhatsApp. Devuélvela desde su ficha:\n${enlace}`,
      { motivo: "Llamada perdida", contacto: quien, enlace });
  }
}

/** Procesa los eventos `calls` del webhook. Para after(): nunca lanza. */
export async function procesarEventosLlamada(eventos: EventoLlamada[]): Promise<void> {
  for (const ev of eventos) {
    try { await aplicarEvento(ev); }
    catch { console.error(`[llamadas] evento_${ev.tipo}_fallo`); }
  }
}
