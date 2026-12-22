import "server-only";

import { randomInt } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
// Lo que manda el asistente por su cuenta también queda en el inbox de Nasus.
import { enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import { GRAPH_VERSION_TP, ventanaAbierta, textoAvisoDueno, type FilaMensaje, type MensajeCliente } from "./whatsapp-propio";
import { PAUSA_PERSONA_MS } from "./whatsapp-ia";
import { contestarConIa } from "./whatsapp-ia-store";
import { anotarOrigen } from "./anuncios-clientes-store";

/**
 * Tu propio número de WhatsApp (Pro). Nasus como Tech Provider: intercambia el código del registro integrado
 * por el token del negocio (solo en Vault), suscribe la app a su cuenta y registra el número.
 * Errores solo con código; nunca tokens, números ni textos en consola.
 */

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION_TP}`;
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
const AVISO_CADA_MS = 30 * 60_000;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

/** Encendido solo con la app aprobada en Meta y las variables puestas. */
export const whatsappPropioListo = () =>
  process.env.ASISTENTE_WA_PROPIO === "true" && !!process.env.NEXT_PUBLIC_META_APP_ID && !!process.env.NEXT_PUBLIC_META_ES_CONFIG_ID && !!(process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET);

export interface Cuenta { espacio_id: string; waba_id: string; phone_number_id: string; numero_visible: string | null; nombre_verificado: string | null; estado: string; error: string | null; conectado_at: string; ia_activa: boolean; ia_instrucciones: string | null; ia_precios: boolean }
const COLS = "espacio_id,waba_id,phone_number_id,numero_visible,nombre_verificado,estado,error,conectado_at,ia_activa,ia_instrucciones,ia_precios";

export async function cuentaDe(espacioId: string): Promise<Cuenta | null> {
  const { data, error } = await db().from("asistente_wa_cuentas").select(COLS).eq("espacio_id", espacioId).maybeSingle();
  if (error) throw new Error("asistente_wa_lectura");
  return data as Cuenta | null;
}

async function graph(path: string, token: string, init: { method?: string; body?: unknown } = {}): Promise<Record<string, unknown>> {
  const res = await fetch(`${GRAPH}/${path}`, {
    method: init.method ?? "GET",
    headers: { authorization: `Bearer ${token}`, ...(init.body ? { "content-type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => ({})) as Record<string, unknown>;
  if (!res.ok) throw new Error(`graph_${res.status}`);
  return json;
}

async function guardarSecreto(pnid: string, token: string, pin: string) {
  const { error } = await db().rpc("asistente_wa_token_guardar", { pnid, token: JSON.stringify({ token, pin }) });
  if (error) throw new Error("asistente_wa_vault");
}
export async function leerToken(pnid: string): Promise<string | null> {
  const { data, error } = await db().rpc("asistente_wa_token_leer", { pnid });
  if (error || typeof data !== "string") return null;
  try { return (JSON.parse(data) as { token?: string }).token ?? null; } catch { return null; }
}

/**
 * Cierra el registro integrado: código → token del negocio → suscribir la app a su cuenta → registrar el número.
 * Devuelve un código de error estable o null.
 */
export async function conectar(espacioId: string, datos: { code: string; wabaId: string; phoneNumberId: string }): Promise<string | null> {
  const appId = process.env.NEXT_PUBLIC_META_APP_ID!, secret = process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET!;
  // El número no puede ser el de Nasus ni estar ya en otro espacio.
  if (datos.phoneNumberId === process.env.WHATSAPP_PHONE_NUMBER_ID) return "numero_nasus";
  const { data: otro } = await db().from("asistente_wa_cuentas").select("espacio_id").eq("phone_number_id", datos.phoneNumberId).maybeSingle();
  if (otro && otro.espacio_id !== espacioId) return "numero_en_uso";

  let token: string;
  try {
    const q = new URLSearchParams({ client_id: appId, client_secret: secret, code: datos.code });
    const res = await fetch(`${GRAPH}/oauth/access_token?${q}`, { signal: AbortSignal.timeout(15_000) });
    const json = await res.json().catch(() => ({})) as { access_token?: unknown };
    if (!res.ok || typeof json.access_token !== "string") return "codigo_invalido";
    token = json.access_token;
  } catch { return "codigo_timeout"; }

  const pin = String(randomInt(100_000, 1_000_000));
  try {
    await graph(`${datos.wabaId}/subscribed_apps`, token, { method: "POST" });
  } catch (err) { return `suscribir:${err instanceof Error ? err.message : "error"}`.slice(0, 40); }
  try {
    await graph(`${datos.phoneNumberId}/register`, token, { method: "POST", body: { messaging_product: "whatsapp", pin } });
  } catch (err) { return `registrar:${err instanceof Error ? err.message : "error"}`.slice(0, 40); }
  let numero: string | null = null, nombre: string | null = null;
  try {
    const info = await graph(`${datos.phoneNumberId}?fields=display_phone_number,verified_name`, token);
    numero = typeof info.display_phone_number === "string" ? info.display_phone_number.slice(0, 30) : null;
    nombre = typeof info.verified_name === "string" ? info.verified_name.slice(0, 120) : null;
  } catch { /* solo informativo */ }

  await guardarSecreto(datos.phoneNumberId, token, pin);
  const ahora = new Date().toISOString();
  const { error } = await db().from("asistente_wa_cuentas").upsert({
    espacio_id: espacioId, waba_id: datos.wabaId, phone_number_id: datos.phoneNumberId, numero_visible: numero, nombre_verificado: nombre,
    estado: "activa", error: null, conectado_at: ahora, updated_at: ahora,
  }, { onConflict: "espacio_id" });
  if (error) return "guardar";
  return null;
}

/** Desconecta: la app deja de recibir su webhook y el token se borra de Vault. Los mensajes guardados se conservan. */
export async function desconectar(espacioId: string): Promise<void> {
  const c = await cuentaDe(espacioId);
  if (!c) return;
  const token = await leerToken(c.phone_number_id);
  if (token) await graph(`${c.waba_id}/subscribed_apps`, token, { method: "DELETE" }).catch(() => null);
  await db().rpc("asistente_wa_token_borrar", { pnid: c.phone_number_id });
  await db().from("asistente_wa_cuentas").update({ estado: "desconectada", updated_at: new Date().toISOString() }).eq("espacio_id", espacioId);
}

/**
 * Webhook: guarda los mensajes de clientes del negocio, deja que el asistente conteste si el dueño lo encendió
 * (fase 2, `contestarConIa`) y avisa al dueño por el 1602 (máx. cada 30 min por contacto) cuando nadie contestó.
 */
export async function recibirMensajes(mensajes: MensajeCliente[], enlaceBandeja: (token: string) => string): Promise<void> {
  for (const m of mensajes) {
    try {
      const { data: c } = await db().from("asistente_wa_cuentas").select(COLS).eq("phone_number_id", m.phoneNumberId).eq("estado", "activa").maybeSingle();
      if (!c) continue;
      const { data: previo } = await db().from("asistente_wa_mensajes").select("created_at").eq("espacio_id", c.espacio_id).eq("contacto", m.from).eq("direccion", "entrante")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db().from("asistente_wa_mensajes").insert({ espacio_id: c.espacio_id, contacto: m.from, nombre: m.nombre, direccion: "entrante", tipo: m.tipo, texto: m.texto, wa_message_id: m.messageId });
      if (error) continue; // duplicado (Meta reintenta) u otro: no se avisa dos veces
      if (m.anuncio) await anotarOrigen(c.espacio_id as string, m);
      // Con la IA encendida: si contestó sin pedir ayuda, no se molesta al dueño; si pidió ayuda, ella avisa.
      const ia = (c as Cuenta).ia_activa ? await contestarConIa(c as Cuenta, m).catch(() => "no" as const) : "no";
      if (ia !== "no") continue;
      if (previo && Date.now() - Date.parse(previo.created_at) < AVISO_CADA_MS) continue;
      const [{ data: esp }, { data: dueno }] = await Promise.all([
        db().from("asistente_espacios").select("token").eq("id", c.espacio_id).single(),
        db().from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", c.espacio_id).eq("rol", "dueno").maybeSingle(),
      ]);
      // El aviso va por el 1602 solo si el dueño habló con su asistente en las últimas 23 h (si no, lo verá en su bandeja).
      if (esp?.token && dueno?.numero && dueno.contexto_at && Date.now() - Date.parse(dueno.contexto_at) < 23 * 3_600_000) {
        await sendWhatsAppText(dueno.numero, textoAvisoDueno(m.nombre, enlaceBandeja(esp.token))).catch(() => null);
      }
    } catch (err) {
      console.error("[asistente/wa] recibir", err instanceof Error ? err.message : "error");
    }
  }
}

export async function listarMensajes(espacioId: string, contacto?: string): Promise<FilaMensaje[]> {
  let q = db().from("asistente_wa_mensajes").select("contacto,nombre,direccion,tipo,texto,created_at,enviado_por").eq("espacio_id", espacioId);
  if (contacto) q = q.eq("contacto", contacto);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(contacto ? 200 : 2000);
  if (error) throw new Error("asistente_wa_lectura");
  return (data ?? []) as FilaMensaje[];
}

/** Responde desde la bandeja con el número del negocio. Solo dentro de la ventana de 24 h. */
export async function responder(espacioId: string, contacto: string, texto: string): Promise<string | null> {
  const c = await cuentaDe(espacioId);
  if (!c || c.estado !== "activa") return "sin_cuenta";
  if (!ventanaAbierta(await listarMensajes(espacioId, contacto))) return "ventana_cerrada";
  const error = await enviarDesdeNegocio(c, contacto, texto, "tablero");
  // Una persona tomó la conversación: la IA calla con este cliente un rato.
  if (!error) await pausarContacto(espacioId, contacto, PAUSA_PERSONA_MS, "persona").catch(() => null);
  return error;
}

/** Manda texto con el número del negocio y lo deja en su bandeja. Devuelve código de error o null. */
export async function enviarDesdeNegocio(c: Cuenta, contacto: string, texto: string, enviadoPor: "tablero" | "ia"): Promise<string | null> {
  const token = await leerToken(c.phone_number_id);
  if (!token) return "sin_token";
  let id: string | null = null;
  try {
    const r = await graph(`${c.phone_number_id}/messages`, token, { method: "POST", body: { messaging_product: "whatsapp", recipient_type: "individual", to: contacto, type: "text", text: { preview_url: false, body: texto } } });
    const m = Array.isArray(r.messages) ? r.messages[0] as { id?: unknown } : null;
    id = typeof m?.id === "string" ? m.id.slice(0, 128) : null;
  } catch (err) {
    const code = err instanceof Error ? err.message : "error";
    if (code === "graph_401") await db().from("asistente_wa_cuentas").update({ estado: "error", error: "token_invalido", updated_at: new Date().toISOString() }).eq("espacio_id", c.espacio_id);
    return code.slice(0, 40);
  }
  await db().from("asistente_wa_mensajes").insert({ espacio_id: c.espacio_id, contacto, direccion: "saliente", tipo: "texto", texto, wa_message_id: id, enviado_por: enviadoPor });
  return null;
}

// ── Fase 2: el asistente contesta (ajustes y pausa por contacto) ─────────────

/** Enciende o apaga la IA y guarda lo que debe saber. Solo dueño o encargado (lo revisa la API). */
export async function ajustarIa(espacioId: string, a: { activa: boolean; instrucciones: string | null; precios: boolean }): Promise<void> {
  const { error } = await db().from("asistente_wa_cuentas").update({ ia_activa: a.activa, ia_instrucciones: a.instrucciones, ia_precios: a.precios, updated_at: new Date().toISOString() }).eq("espacio_id", espacioId);
  if (error) throw new Error("asistente_wa_escritura");
}

export async function pausarContacto(espacioId: string, contacto: string, ms: number, motivo: "persona" | "ayuda" | "manual"): Promise<void> {
  const ahora = Date.now();
  // Una pausa corta nunca acorta una manual más larga.
  const { data } = await db().from("asistente_wa_contactos").select("ia_pausada_hasta").eq("espacio_id", espacioId).eq("contacto", contacto).maybeSingle();
  const hasta = Math.max(ahora + ms, data?.ia_pausada_hasta ? Date.parse(data.ia_pausada_hasta) : 0);
  const { error } = await db().from("asistente_wa_contactos").upsert({ espacio_id: espacioId, contacto, ia_pausada_hasta: new Date(hasta).toISOString(), motivo, updated_at: new Date(ahora).toISOString() }, { onConflict: "espacio_id,contacto" });
  if (error) throw new Error("asistente_wa_escritura");
}

/** «Devolver a la IA»: quita la pausa de ese cliente. */
export async function reanudarContacto(espacioId: string, contacto: string): Promise<void> {
  const { error } = await db().from("asistente_wa_contactos").upsert({ espacio_id: espacioId, contacto, ia_pausada_hasta: null, motivo: null, updated_at: new Date().toISOString() }, { onConflict: "espacio_id,contacto" });
  if (error) throw new Error("asistente_wa_escritura");
}

/** Pausa de la IA con un cliente. `activa`: sigue vigente ahora. */
export async function pausaDe(espacioId: string, contacto: string): Promise<{ hasta: string | null; motivo: string | null; activa: boolean }> {
  const { data } = await db().from("asistente_wa_contactos").select("ia_pausada_hasta,motivo").eq("espacio_id", espacioId).eq("contacto", contacto).maybeSingle();
  const hasta: string | null = data?.ia_pausada_hasta ?? null;
  return { hasta, motivo: data?.motivo ?? null, activa: !!hasta && Date.parse(hasta) > Date.now() };
}

export const enlaceBandeja = (token: string) => `${sitio()}/asistente/${token}/whatsapp`;
