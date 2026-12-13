import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { recordCrmActivity } from "@/lib/crm/service";
import { aE164, ESTADOS_ABIERTOS, siguienteEstado, twimlPuente, type EstadoTel } from "./twilio-core";
import { tokenEstado } from "./twilio-firma";

/**
 * Llamadas telefónicas del CRM con Twilio (fase 1: puente). Solo servidor. Llaves en Vercel:
 * TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN (SENSIBLE), TWILIO_NUMERO (el número de Twilio, E.164) y
 * TWILIO_MI_TELEFONO (tu celular, al que suena primero). Sin las cuatro, el botón no aparece y nada se llama.
 * Tabla crm_telefono_llamadas (migración 0077): número marcado, estado y duración; nunca en consola (solo códigos).
 */
type Fila = { id: string; contact_id: string; numero: string; call_sid: string | null; estado: EstadoTel; duracion_seg: number | null; interaccion_id: string | null; created_at: string };
const COLS = "id,contact_id,numero,call_sid,estado,duracion_seg,interaccion_id,created_at";

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("database_unavailable");
  return c;
}
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const secreto = () => process.env.ADMIN_JWT_SECRET ?? "";

export function configTwilio() {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim(), token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const numero = aE164(process.env.TWILIO_NUMERO), mio = aE164(process.env.TWILIO_MI_TELEFONO);
  return sid && /^AC[0-9a-f]{32}$/.test(sid) && token && numero && mio && secreto() ? { sid, token, numero, mio } : null;
}
export const twilioConfigurado = () => configTwilio() !== null;

export const urlEstado = (id: string, pierna: "admin" | "lead") => `${sitio()}/api/twilio/voz/estado?id=${id}&p=${pierna}&t=${tokenEstado(id, secreto())}`;

export type Res<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

/** Inicia el puente hacia el lead. Una llamada abierta a la vez (las abiertas de >2 h se consideran muertas). */
export async function llamarPorTelefono(contactId: string): Promise<Res<{ id: string; estado: EstadoTel }>> {
  const cfg = configTwilio();
  if (!cfg) return { ok: false, status: 503, error: "Las llamadas por teléfono no están configuradas." };
  if (!/^[0-9a-f-]{36}$/i.test(contactId)) return { ok: false, status: 404, error: "No existe el contacto." };
  const c = db();
  const { data: lead } = await c.from("whatsapp_leads").select("numero").eq("id", contactId).maybeSingle();
  const destino = aE164((lead as { numero?: string } | null)?.numero);
  if (!destino) return { ok: false, status: 400, error: "El contacto no tiene un teléfono válido." };
  const desde = new Date(Date.now() - 2 * 3600_000).toISOString();
  const { data: abiertas } = await c.from("crm_telefono_llamadas").select("id").in("estado", ESTADOS_ABIERTOS).gte("created_at", desde).limit(1);
  if (abiertas?.length) return { ok: false, status: 409, error: "Ya hay una llamada en curso." };

  const { data: fila, error } = await c.from("crm_telefono_llamadas").insert({ contact_id: contactId, numero: destino }).select("id").single();
  if (error || !fila) { console.error(`[telefono] alta_fallo code=${error?.code ?? "sin_fila"}`); return { ok: false, status: 500, error: "No se pudo iniciar." }; }
  const id = (fila as { id: string }).id;

  const cuerpo = new URLSearchParams({ To: cfg.mio, From: cfg.numero, Twiml: twimlPuente(destino, cfg.numero, urlEstado(id, "lead")), StatusCallback: urlEstado(id, "admin"), StatusCallbackMethod: "POST", Timeout: "25" });
  for (const ev of ["initiated", "ringing", "answered", "completed"]) cuerpo.append("StatusCallbackEvent", ev);
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.sid}/Calls.json`, {
      method: "POST", body: cuerpo, signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Basic ${Buffer.from(`${cfg.sid}:${cfg.token}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
    });
    const j = await r.json().catch(() => null) as { sid?: string; code?: number } | null;
    if (!r.ok || !j?.sid) {
      const codigo = `twilio_${j?.code ?? r.status}`;
      console.error(`[telefono] ${codigo}`);
      await c.from("crm_telefono_llamadas").update({ estado: "fallida", error_codigo: codigo, updated_at: new Date().toISOString() }).eq("id", id);
      return { ok: false, status: 502, error: `Twilio no pudo llamar (${codigo}).` };
    }
    await c.from("crm_telefono_llamadas").update({ call_sid: j.sid, estado: "llamando_a_ti", updated_at: new Date().toISOString() }).eq("id", id).eq("estado", "iniciando");
    return { ok: true, data: { id, estado: "llamando_a_ti" } };
  } catch {
    console.error("[telefono] twilio_red");
    await c.from("crm_telefono_llamadas").update({ estado: "fallida", error_codigo: "twilio_red", updated_at: new Date().toISOString() }).eq("id", id);
    return { ok: false, status: 502, error: "No se pudo contactar a Twilio." };
  }
}

export async function estadoLlamadaTel(id: string): Promise<{ estado: EstadoTel; duracion_seg: number | null } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from("crm_telefono_llamadas").select("estado,duracion_seg").eq("id", id).maybeSingle();
  return (data as { estado: EstadoTel; duracion_seg: number | null } | null) ?? null;
}

/** Colgar desde el panel: termina la llamada a tu celular (y con ella el puente). */
export async function colgarTel(id: string): Promise<boolean> {
  const cfg = configTwilio();
  if (!cfg || !/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { data } = await db().from("crm_telefono_llamadas").select("call_sid,estado").eq("id", id).maybeSingle();
  const f = data as { call_sid: string | null; estado: EstadoTel } | null;
  if (!f?.call_sid || !ESTADOS_ABIERTOS.includes(f.estado)) return false;
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.sid}/Calls/${f.call_sid}.json`, {
    method: "POST", body: new URLSearchParams({ Status: "completed" }), signal: AbortSignal.timeout(10_000),
    headers: { authorization: `Basic ${Buffer.from(`${cfg.sid}:${cfg.token}`).toString("base64")}`, "content-type": "application/x-www-form-urlencoded" },
  }).catch(() => null);
  if (!r?.ok) console.error(`[telefono] colgar_${r?.status ?? "red"}`);
  return !!r?.ok;
}

/** Aplica un callback de Twilio (ya con firma validada). Al cerrar, registra la llamada en la ficha una sola vez. */
export async function aplicarCallback(id: string, pierna: "admin" | "lead", p: Record<string, string>): Promise<void> {
  const c = db();
  const { data } = await c.from("crm_telefono_llamadas").select(COLS).eq("id", id).maybeSingle();
  const f = data as Fila | null;
  if (!f) return;
  if (pierna === "admin" && f.call_sid && p.CallSid && p.CallSid !== f.call_sid) return;
  const nuevo = siguienteEstado(f.estado, pierna, p.CallStatus ?? "", p.DialCallStatus);
  const dur = pierna === "lead" && p.CallDuration && /^\d+$/.test(p.CallDuration) ? Number(p.CallDuration) : null;
  const cambios: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (nuevo !== f.estado) cambios.estado = nuevo;
  if (dur != null) cambios.duracion_seg = dur;
  if (Object.keys(cambios).length > 1) {
    // Condicional: si otro callback ya cambió el estado, no se pisa.
    await c.from("crm_telefono_llamadas").update(cambios).eq("id", id).eq("estado", f.estado);
  }
  if (ESTADOS_ABIERTOS.includes(nuevo) || f.interaccion_id) return;
  // Cerrada: una sola fila en crm_interacciones (la toma quien gane el UPDATE de interaccion_id).
  const duracion = dur ?? f.duracion_seg ?? 0;
  const resultado = nuevo === "terminada" && duracion > 0 ? "realizada" : nuevo === "cancelada" || nuevo === "fallida" ? null : "no_contesto";
  if (!resultado) return; // no contestaste tú o Twilio falló: no hubo llamada con el lead
  const marca = crypto.randomUUID();
  const { data: tomada } = await c.from("crm_telefono_llamadas").update({ interaccion_id: marca }).eq("id", id).is("interaccion_id", null).select("id");
  if (!tomada?.length) return;
  const { data: inter, error } = await c.from("crm_interacciones").insert({
    contact_id: f.contact_id, tipo: "llamada", resultado, medio: "telefono", fuente: "telefono",
    ocurrio_at: f.created_at, duracion_min: duracion > 0 ? Math.max(1, Math.round(duracion / 60)) : null, notas: "",
  }).select("id").single();
  if (error || !inter) { console.error(`[telefono] interaccion_fallo code=${error?.code ?? "sin_fila"}`); return; }
  await c.from("crm_telefono_llamadas").update({ interaccion_id: (inter as { id: string }).id }).eq("id", id);
  await recordCrmActivity({ contactId: f.contact_id, eventType: "llamada_registrada", actor: "human", metadata: { interaccion_id: (inter as { id: string }).id, resultado, duracion_min: duracion ? Math.round(duracion / 60) : null, medio: "telefono" } }).catch(() => {});
}
