import { isInternalReasoning } from "@/lib/whatsapp/razonamiento";
import { adminVaAConsola, claveEnTexto, ocultarSecretos, sinPrefijoConsola } from "@/lib/whatsapp/identidad";
import { atenderConsola } from "@/lib/whatsapp/consola";
import { after, NextRequest, NextResponse } from "next/server";
import { getAnthropic } from "@/lib/anthropic/client";
import { sendWhatsAppText } from "@/lib/whatsapp/client";
import { enviarTicket, notifyAsesorRequest } from "@/lib/whatsapp/notify";
import { buildSystemPrompt, WHATSAPP_MAX_TOKENS, WHATSAPP_MODEL } from "@/lib/whatsapp/prompt";
import { checkRateLimit, markMessageSeen } from "@/lib/whatsapp/rate-limit";
import { verifyMetaSignature } from "@/lib/whatsapp/signature";
import {
  getCliente,
  tieneHistorial,
  getConversationMode,
  getHistorial,
  ensureConversation,
  resolveConversationId,
  saveMessage,
} from "@/lib/whatsapp/store";
import { shouldAutoRespond } from "@/lib/whatsapp/conversation-policy";
import { construirTicket, detectarSolicitud, formatearHistorial } from "@/lib/whatsapp/ticket";
import { callLLM } from "@/lib/llm/provider";
import { ALL_TOOLS } from "@/lib/llm/tools";
import { executeToolCall, ensureLeadPersisted } from "@/lib/whatsapp/agent-handlers";
import { isNumberInMasterAdminAllowlist, maskPhoneNumber, normalizePhoneNumber } from "@/lib/whatsapp/groq-allowlist";
import { createMasterAgentRepository } from "@/lib/whatsapp/master-agent";
import { asistenteActivo, esDelAsistente, estadoEspacioDe, manejarAsistente } from "@/lib/asistente/agente";
import { esCampanaAsistente } from "@/lib/asistente/giro";
import { anuncioDeNota, atenderNoticiero } from "@/lib/noticiero/atender";
import { bajaPorNumero } from "@/lib/noticiero/store";
import { esLeadDeAgencia } from "@/lib/asistente/crm";
import { separarPayload } from "@/lib/asistente/whatsapp-propio";
import { procesarLlamadasNegocio } from "@/lib/asistente/llamadas-negocio";
import { enlaceBandeja, recibirMensajes } from "@/lib/asistente/whatsapp-propio-store";
import { observeConfiguredHumanMessage } from "@/lib/whatsapp/passive-observer";
import type {
  ClienteContexto,
  DeteccionSolicitud,
  IncomingMessage,
  StoredMessage,
  WhatsAppWebhookPayload,
} from "@/lib/whatsapp/types";
import type { LLMCreateParams, LLMMessage, LLMResponse, GroqCallBudget } from "@/lib/llm/provider";
import { createGroqCallBudget, type ProviderType } from "@/lib/llm/provider";
import type { ToolName } from "@/lib/llm/tools";
import type { ToolResult } from "@/lib/llm/tool-results";
import { extractAttributionToken } from "@/lib/acquisition/attribution";
import { extractInvisibleId } from "@/lib/acquisition/invisible-id";
import { atribucionDeClic, metaCampaignNameForAd, recordMetaAdReferral, resolveAndAssociateAttribution, resolveAttributionByPhrase } from "@/lib/acquisition/server";
import { bindCanonicalToolInput } from "@/lib/whatsapp/tool-context";
import { isOptOutMessage, revokeConsent } from "@/lib/crm/consents";
import { buildLookupCandidates } from "@/lib/whatsapp/qa-reset-candidates";
import { createServiceClient } from "@/lib/supabase/service";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { altaIntencionDesde, avisarTurno, esPrimerMensaje, marcarPideHumano, registrarAviso } from "@/lib/whatsapp/avisos-admin";
import { avisarRespuestaCotizacion } from "@/lib/cotizaciones/envio";
import { extraerEventosLlamada } from "@/lib/whatsapp/llamadas-core";
import { procesarEventosLlamada } from "@/lib/whatsapp/llamadas";
import { extraerEntregas } from "@/lib/whatsapp/entrega";
import { enviarYGuardar, registrarEntregas } from "@/lib/whatsapp/entrega-store";

export const maxDuration = 30;

const MAX_MESSAGE_CHARS = 1000;

// Sin el número de la agencia: la persona ya está escribiendo justo a ese
// número, así que dárselo aquí es una referencia circular.
const RESPUESTA_ASESOR =
  "Claro que sí. Ya le avisé al equipo y en breve un asesor de Nasus Agency " +
  "te escribe por aquí mismo.";

const RESPUESTA_NO_TEXTO =
  "Por ahora solo puedo leer mensajes de texto. Escríbeme tu pregunta y con gusto te ayudo.";

const RESPUESTA_BAJA =
  "Listo, ya no te enviaremos novedades por WhatsApp. Si nos escribes, te seguimos atendiendo con gusto.";

const RESPUESTA_ERROR =
  "Tuve un problema para procesar tu mensaje. ¿Puedes intentarlo de nuevo?";

/** Quita acentos y baja a minúsculas para detectar palabras clave. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function pideAsesor(text: string): boolean {
  const t = normalize(text);
  return t.includes("humano") || t.includes("asesor");
}

function logError(scope: string, err: unknown): void {
  console.error(`[whatsapp/webhook] ${scope}:`, err instanceof Error ? err.message : String(err));
}

// ─── GET: verificación del webhook por parte de Meta ──────────────────────────

export async function GET(req: NextRequest) {
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
  const params = req.nextUrl.searchParams;

  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");

  if (!verifyToken || mode !== "subscribe" || token !== verifyToken || !challenge) {
    return new NextResponse(null, { status: 403 });
  }

  // Meta espera el challenge en texto plano, sin comillas ni JSON.
  return new NextResponse(challenge, {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

// ─── POST: mensajes entrantes ─────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // El cuerpo crudo es lo que Meta firmó: no re-serializar el JSON.
  const rawBody = await req.text();

  const valid = await verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"));
  if (!valid) {
    console.warn("[whatsapp/webhook] firma inválida o WHATSAPP_APP_SECRET sin configurar");
    return new NextResponse(null, { status: 401 });
  }

  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  // Números de negocios conectados (Nasus Assistant · Tech Provider): nunca entran al CRM de Nasus.
  const separado = separarPayload(payload, process.env.WHATSAPP_PHONE_NUMBER_ID);
  if (separado.clientes.length > 0) after(() => recibirMensajes(separado.clientes, enlaceBandeja));
  if (separado.llamadas.length > 0) after(() => procesarLlamadasNegocio(separado.llamadas));
  payload = separado.nasus;

  // Palomitas: enviado, entregado, leído o por qué falló cada mensaje del 1602.
  const entregas = extraerEntregas(payload);
  if (entregas.length > 0) after(() => registrarEntregas(entregas));

  const mensajes = extractMessages(payload);
  const llamadas = extraerEventosLlamada(payload);
  if (llamadas.length > 0) after(() => procesarEventosLlamada(llamadas));

  // Meta reintenta si no recibe 200 rápido: se responde ya y se procesa después.
  if (mensajes.length > 0) {
    after(async () => {
      for (const mensaje of mensajes) {
        await procesarMensaje(mensaje);
      }
    });
  }

  return new NextResponse(null, { status: 200 });
}

// ─── Extracción ───────────────────────────────────────────────────────────────

function extractMessages(payload: WhatsAppWebhookPayload): IncomingMessage[] {
  const out: IncomingMessage[] = [];

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value?.messages) continue;

      // El nombre de perfil viene en `contacts`, indexado por wa_id.
      const nombres = new Map<string, string>();
      for (const contacto of value.contacts ?? []) {
        if (contacto.wa_id && contacto.profile?.name) {
          nombres.set(contacto.wa_id, contacto.profile.name);
        }
      }

      for (const msg of value.messages) {
        if (!msg?.id || !msg.from) continue;
        // Reaccionar con un emoji a un mensaje no es escribir: nadie contesta.
        if (msg.type === "reaction") continue;

        // En una imagen el texto útil es el pie de foto, si lo trae.
        const esImagen = msg.type === "image";
        const esVideo = msg.type === "video";
        const texto =
          msg.type === "text"
            ? (msg.text?.body ?? "").trim()
            : esImagen
              ? (msg.image?.caption ?? "").trim()
              : "";

        out.push({
          messageId: msg.id,
          from: msg.from,
          text: texto,
          profileName: nombres.get(msg.from),
          mediaId: esImagen ? msg.image?.id : undefined,
          mediaMime: esImagen ? msg.image?.mime_type : undefined,
          audioId: msg.type === "audio" ? msg.audio?.id : undefined,
          audioMime: msg.type === "audio" ? msg.audio?.mime_type : undefined,
          video: esVideo && msg.video?.id ? { id: msg.video.id, mime: msg.video.mime_type ?? "video/mp4", pie: (msg.video.caption ?? "").trim().slice(0, 1000) } : undefined,
          documento: msg.type === "document" && msg.document?.id
            ? { id: msg.document.id, mime: msg.document.mime_type ?? "", nombre: (msg.document.filename ?? "").slice(0, 120) }
            : undefined,
          adReferral: msg.referral
            ? {
                adId: msg.referral.source_id ?? null,
                sourceType: msg.referral.source_type ?? null,
                sourceUrl: msg.referral.source_url ?? null,
                headline: msg.referral.headline ?? null,
                body: msg.referral.body ?? null,
                ctwaClid: msg.referral.ctwa_clid ?? null,
              }
            : undefined,
        });
      }
    }
  }

  return out;
}

// ─── Procesamiento ────────────────────────────────────────────────────────────

async function procesarMensaje(mensaje: IncomingMessage): Promise<void> {
  const { messageId, from, profileName, mediaId, mediaMime, audioId, audioMime } = mensaje;
  const tokenResult = extractAttributionToken(mensaje.text);
  const hidden = extractInvisibleId(tokenResult.cleanText);
  const text = hidden.cleanText;
  const tokenAttributionId = tokenResult.attributionId ?? hidden.attributionId;
  // Solo un contador, sin datos del mensaje: sirve para saber si WhatsApp conserva el ID invisible.
  if (hidden.attributionId) console.log("[acquisition] attribution_method=invisible_id");
  const isMasterAdmin = isNumberInMasterAdminAllowlist(
    from,
    process.env.WHATSAPP_MASTER_ADMIN_NUMBERS,
  );

  if (!markMessageSeen(messageId)) return;

  // El referral del anuncio clic-a-WhatsApp se registra una sola vez por mensaje (lo piden el asistente y el CRM).
  let campana: Promise<string | null> | null = null;
  const campanaDelAnuncio = () => (campana ??= metaCampaignNameForAd(mensaje.adReferral?.adId ?? null).catch(() => null));
  let referralId: Promise<string | null> | null = null;
  const idDelAnuncio = () => mensaje.adReferral
    ? (referralId ??= campanaDelAnuncio().then((c) => recordMetaAdReferral(mensaje.adReferral!, c)).catch(() => null))
    : Promise.resolve(null);

  // Noticiero: quien pide la noticia que vio en redes, y lo que siga hablando de ella. Va antes que ventas y que el
  // Assistant; lo que abre una prueba, viene de un botón o del anuncio de otra cosa, o ya es plática de venta no entra aquí.
  if (!(text && isOptOutMessage(text)) && !(isMasterAdmin && sinPrefijoConsola(text) !== null)) {
    const conv = await resolveConversationId(from);
    const ad = mensaje.adReferral;
    const anuncio = async () => ad ? [ad.headline, ad.body, await campanaDelAnuncio()].filter(Boolean).join(" ") : null;
    const atendido = await atenderNoticiero({
      from, text, messageId, conversationId: conv, mediaId: mediaId ?? audioId, mediaMime: mediaId ? mediaMime : audioMime,
      conMedia: !!(mediaId || audioId || mensaje.video || mensaje.documento),
      especial: async () => isMasterAdmin || esDelAsistente(from).catch(() => true),
      enManos: async () => !isMasterAdmin && !shouldAutoRespond(await getConversationMode(conv, from)),
      anuncio,
      libre: async () => {
        if (tokenAttributionId || (ad && !anuncioDeNota(await anuncio(), text))) return false;
        const [cliente, historia, lead] = await Promise.all([getCliente(from).catch(() => true), tieneHistorial(conv), esLeadDeAgencia(from)]);
        return !cliente && !historia && !lead;
      },
    });
    if (atendido) {
      // El clic del anuncio también cuenta en Adquisición (clientes y admins, no: como en ventas).
      if (ad && !isMasterAdmin && !(await getCliente(from).catch(() => true))) await idDelAnuncio();
      return;
    }
  }

  // Nasus Assistant (inventario por WhatsApp): solo atiende a números de un espacio o a quien
  // escribe la palabra de alta. Apagado por defecto (ASISTENTE_ACTIVO); si no lo atiende,
  // el flujo de Nasus sigue igual. «BAJA» sigue el flujo normal de permisos.
  // La conversación queda en el inbox de Nasus (entrante y respuestas del asistente), sin el bot de
  // ventas ni avisos de prospecto. Si una persona la tomó (modo human o paused), el asistente calla.
  // Un número de administrador es una sola cosa a la vez: su propio asistente si tiene una prueba o plan vigente,
  // y si no, la consola. «admin …» siempre va a la consola. Nunca pasa por ventas ni genera avisos.
  const consola = isMasterAdmin && await vaAConsola(from, text);
  if (!consola && asistenteActivo() && !(text && isOptOutMessage(text))) {
    const convId = await resolveConversationId(from);
    const clave = text ? claveEnTexto(text) : null;
    const respuestas: string[] = [];
    let pidioNasus: "pidio_asesor" | "alta_intencion" | null = null;
    let entranteGuardado = false;
    const guardarEntrante = async () => {
      if (entranteGuardado) return;
      entranteGuardado = true;
      await saveMessage({ conversationId: convId, numero: from, direccion: "entrante", contenido: text ? ocultarSecretos(text, clave) : null, mediaId: mediaId ?? audioId, mediaMime: mediaId ? mediaMime : audioMime, messageId, senderType: "contact" });
      await ensureConversation(convId, from);
    };
    if (isMasterAdmin || shouldAutoRespond(await getConversationMode(convId, from))) {
      const enviar = async (to: string, texto: string) => {
        await guardarEntrante();
        // La contraseña del tablero y el enlace de un solo uso no se guardan en el historial.
        const visible = ocultarSecretos(texto, clave);
        await enviarYGuardar(() => sendWhatsAppText(to, texto), { conversationId: convId, numero: from, direccion: "saliente", contenido: visible, senderType: "ai", adminActor: "asistente" });
        respuestas.push(visible);
      };
      const atendido = await manejarAsistente({
        // El pie de un video solo lo lee el asistente (el bot de ventas de Nasus sigue sin verlo).
        from, text: text || mensaje.video?.pie || "", enviar,
        imagen: mediaId ? { id: mediaId, mime: mediaMime ?? "image/jpeg" } : undefined,
        audio: audioId ? { id: audioId, mime: audioMime ?? "audio/ogg" } : undefined,
        video: mensaje.video ? { id: mensaje.video.id, mime: mensaje.video.mime } : undefined,
        documento: mensaje.documento,
        // Quiere cotizar, contratar o hablar con una persona de Nasus: deja de ser cosa del asistente.
        avisarNasus: async (tipo) => { pidioNasus = tipo === "cotizar" ? "alta_intencion" : "pidio_asesor"; },
        // Campaña del clic: ID invisible del botón del sitio o referral del anuncio clic-a-WhatsApp.
        // Primer contacto: sin historial en el 1602, no es cliente, ni admin, ni lead de la agencia.
        primerContacto: async () => {
          if (isMasterAdmin) return false;
          if (await getCliente(from).catch(() => true)) return false;
          if (await tieneHistorial(convId)) return false;
          return !(await esLeadDeAgencia(from));
        },
        // ¿El clic vino de un botón de Nasus Assistant o de un anuncio de Meta de una campaña del Assistant?
        // Así cualquier primer mensaje arranca la prueba (primerContacto sigue aplicando).
        desdeAsistente: async () => {
          if (tokenAttributionId) {
            const a = await atribucionDeClic(tokenAttributionId).catch(() => null);
            return !!a?.cta && a.cta.startsWith("asistente");
          }
          // Clientes y admins nunca entran a una prueba: ni se registra el clic aquí (lo hace el CRM como siempre).
          if (!mensaje.adReferral || isMasterAdmin) return false;
          if (await getCliente(from).catch(() => true)) return false;
          const id = await idDelAnuncio();
          const a = id ? await atribucionDeClic(id).catch(() => null) : null;
          return esCampanaAsistente(a?.campaign);
        },
        atribucion: async () => {
          const id = tokenAttributionId ?? await idDelAnuncio();
          return id ? atribucionDeClic(id) : null;
        },
      }).catch((err) => { logError("asistente", err); return false; });
      if (atendido) {
        await guardarEntrante();
        if (isMasterAdmin) return;
        const motivo = pidioNasus as "pidio_asesor" | "alta_intencion" | null;
        if (motivo) await marcarPideHumano(from, motivo);
        const avisado = motivo ? await registrarAviso(convId, motivo) : false;
        if (!avisado) {
          const estado = await estadoEspacioDe(from).catch(() => "activo" as const); // si no se sabe, no se reenvía nada
          await avisarTurno({ conversationId: convId, numero: from, quien: "asistente", espacio: estado, dijo: text ? ocultarSecretos(text, clave) : mediaId ? "📷 (foto)" : audioId ? "🎤 (audio)" : "(archivo)", respuesta: respuestas.join("\n\n"), primero: await esPrimerMensaje(convId) });
        }
        return;
      }
    } else if (await esDelAsistente(from).catch(() => false)) {
      await guardarEntrante();
      await registrarAviso(convId, "sin_respuesta");
      return;
    }
  }

  // Se resuelve el cliente antes del rate limit porque la cuota depende de si
  // está dado de alta: 100/hora para clientes, 30/hora para desconocidos.
  const cliente = isMasterAdmin ? null : await getCliente(from);

  // Anuncio "clic a WhatsApp" de Meta: se registra como evento de adquisición y se
  // liga al lead igual que el token [N:...] del sitio. Best-effort: nunca rompe el flujo.
  let attributionId = tokenAttributionId;
  if (!attributionId && mensaje.adReferral && !cliente && !isMasterAdmin) {
    attributionId = await idDelAnuncio();
  }
  // Botón del sitio sin código: la frase prellenada identifica de qué botón vino.
  if (!attributionId && !cliente && !isMasterAdmin) {
    attributionId = await resolveAttributionByPhrase(text).catch(() => null);
  }

  const conversationId = await resolveConversationId(from);

  await saveMessage({
    conversationId,
    numero: from,
    direccion: "entrante",
    contenido: text || null,
    // El audio se guarda como referencia (media_id de Meta) para escucharlo en el inbox; no se copia el archivo.
    mediaId: mediaId ?? audioId,
    mediaMime: mediaId ? mediaMime : audioMime,
    messageId,
    senderType: isMasterAdmin ? "human" : "contact",
    adminActor: isMasterAdmin ? "master_admin" : undefined,
  });
  await ensureConversation(conversationId, from);

  if (isMasterAdmin) {
    try {
      const respuesta = text
        ? await atenderConsola({ text: sinPrefijoConsola(text) ?? text, conversationId, adminNumber: from })
        : "Aquí solo leo texto. Escríbeme lo que quieras saber o registrar.";
      await responder(conversationId, from, respuesta, "consola");
    } catch (err) {
      logError("master_agent", err);
      await responder(conversationId, from, "No pude completar la operación administrativa; no apliqué cambios sensibles.", "consola");
    }
    return;
  }

  // "BAJA" retira el permiso de novedades por WhatsApp (lo promete el aviso de
  // privacidad). Solo cuenta si es TODO el mensaje; cualquier otra plática sigue igual.
  if (text && isOptOutMessage(text)) {
    try {
      const numero = normalizePhoneNumber(from);
      const lead = await createServiceClient()?.from("whatsapp_leads").select("id").in("numero", buildLookupCandidates(numero)).limit(1).maybeSingle();
      await revokeConsent({ contactId: lead?.data?.id ?? null, channel: "whatsapp", address: numero, source: "whatsapp" });
      await bajaPorNumero(from); // también lo saca del noticiero
      await responder(conversationId, from, RESPUESTA_BAJA);
    } catch (err) {
      logError("opt_out", err);
    }
    return;
  }

  const conversationMode = await getConversationMode(conversationId, from);
  // ¿Tiene una cotización enviada? Su mensaje cuenta como respuesta y se avisa al admin.
  await avisarRespuestaCotizacion(from, text || null);
  if (!shouldAutoRespond(conversationMode)) {
    // Nadie automático va a contestar: avisar al admin (y recordarle si no responde).
    await registrarAviso(conversationId, "sin_respuesta");
    if (conversationMode === "human" && text) {
      try {
        const observation = await observeConfiguredHumanMessage({
          text,
          conversationId,
          messageId,
          direction: "inbound",
        });
        console.log(`[whatsapp] ${maskPhoneNumber(from)} passive_observer=${observation.reason}`);
      } catch (err) {
        logError("passive_observer_inbound", err);
      }
    }
    console.log(`[whatsapp] ${maskPhoneNumber(from)} auto_response_skipped mode=${conversationMode}`);
    return;
  }

  // Mientras sea prospecto se avisa cada mensaje junto con lo que contestó la IA (abajo, `avisarTurno`).
  const primero = await esPrimerMensaje(conversationId);
  const avisarVentas = (respuesta: string) => avisarTurno({ conversationId, numero: from, quien: "ventas", espacio: null, primero, respuesta, dijo: text || (mediaId ? "📷 (foto)" : audioId ? "🎤 (audio)" : "(sin texto)") });

  // El límite solo frena la respuesta AUTOMÁTICA (y su costo de IA). El mensaje ya
  // quedó guardado arriba y, si una persona tomó la conversación, ni siquiera se
  // llega aquí: así el equipo nunca pierde mensajes de un prospecto. Al alcanzar el
  // límite se deja de responder en silencio para no alimentar un bucle.
  if (!(await checkRateLimit(from, cliente !== null))) {
    console.warn("[whatsapp/webhook] límite por número alcanzado");
    if (primero) await avisarVentas("");
    return;
  }

  // El historial se lee después de guardar, así que ya incluye este mensaje.
  const historial = await getHistorial(conversationId);

  try {
    // Sin texto ni imagen no hay nada que interpretar (audio, sticker, etc.).
    if (!text && !mediaId) {
      await responder(conversationId, from, RESPUESTA_NO_TEXTO);
      await avisarVentas(RESPUESTA_NO_TEXTO);
      return;
    }

    if (text && pideAsesor(text)) {
      if (!cliente) {
        const persisted = await executeToolCall("guardar_actualizar_lead", {
          numero: from,
          nombre_contacto: profileName,
          stage: "qualified",
          requiere_humano: true,
          razon_handoff: "El prospecto pidió hablar con un asesor",
          problema_descrito: text.slice(0, 150),
        });
        if (!("exito" in persisted) || persisted.exito !== true) {
          console.error(`[whatsapp] ${maskPhoneNumber(from)} advisor_escalation_blocked lead_persistence_failed`);
          await responder(conversationId, from, RESPUESTA_ERROR);
          await avisarVentas(RESPUESTA_ERROR);
          return;
        }
      }
      await escalarAAsesor(conversationId, from, profileName);
      await registrarAviso(conversationId, "pidio_asesor");
      if (attributionId && !cliente) await resolveAndAssociateAttribution(attributionId, from).catch(() => {});
      return;
    }

    // Todos los contactos (prospectos y clientes) pasan por el agente con
    // herramientas: conversa, califica y mueve el lead en el CRM. Si el agente
    // falla, se usa la respuesta clásica sin herramientas (y su ticket).
    const maskedNumber = maskPhoneNumber(from);
    const startTime = Date.now();

    let respuesta: string;
    let altaIntencion = false;
    try {
      let finalProvider: ProviderType = "claude";
      respuesta = await callGroqAgent(text, historial, from, profileName, {
        callLLM,
        executeToolCall,
        canonicalConversationId: conversationId,
        onProviderUsed: used => { finalProvider = used; },
      });
      console.log(
        `[whatsapp] ${maskedNumber} agent_completed ${Date.now() - startTime}ms | provider_final=${finalProvider} | ${cliente ? "cliente" : "prospecto"}`
      );
      altaIntencion = await altaIntencionDesde(from, new Date(startTime));
    } catch (agentErr) {
      logError(`agente fallo, respuesta clasica (${Date.now() - startTime}ms)`, agentErr);

      const deteccion = await detectarSolicitud({
        mensaje: text,
        historial,
        cliente,
        tieneImagen: Boolean(mediaId),
      });

      respuesta = await responderConClaude(text, historial, cliente, deteccion);

      // El ticket se manda antes de contestar: si la API de WhatsApp falla, el
      // equipo se entera igual de la solicitud.
      if (deteccion) {
        altaIntencion = true;
        await enviarTicketDeSolicitud({
          deteccion,
          numero: from,
          profileName,
          cliente,
          mediaId,
          historial,
        });
      }
    }

    // Red de seguridad determinista: el flujo de Groq exitoso ya garantiza el
    // lead internamente, pero el flujo Claude clásico (default para números no
    // autorizados) y el fallback por error de Groq nunca invocaban esta tool.
    // Idempotente y de bajo costo: si el lead ya existe, no hace nada.
    await ensureLeadPersisted({
      numero: from,
      nombreContacto: profileName,
      problemaDescrito: text,
      esCliente: Boolean(cliente),
    });

    await responder(conversationId, from, respuesta);
    if (!(altaIntencion && await registrarAviso(conversationId, "alta_intencion"))) await avisarVentas(respuesta);
    // El tool de Groq ya creó/actualizó el lead. La asociación es best-effort:
    // una atribución ausente o una migración pendiente nunca rompe el webhook.
    if (attributionId && !cliente) {
      await resolveAndAssociateAttribution(attributionId, from);
    }
  } catch (err) {
    // Sin contenido del mensaje ni número completo en el log.
    logError("error procesando mensaje", err);
    try {
      await responder(conversationId, from, RESPUESTA_ERROR);
      await avisarVentas(RESPUESTA_ERROR);
    } catch {
      // Si tampoco se puede enviar, no queda nada por hacer.
    }
  }
}

/** ¿Este mensaje del admin va a la consola? Si algo falla, sí: nunca al bot de ventas. */
async function vaAConsola(from: string, text: string): Promise<boolean> {
  try {
    const [espacio, conv] = await Promise.all([asistenteActivo() ? estadoEspacioDe(from) : null, resolveConversationId(from)]);
    const pendiente = await createMasterAgentRepository()?.getState(conv);
    return adminVaAConsola({ texto: text, espacio, confirmacionPendiente: !!pendiente });
  } catch { return true; }
}

/** Envía y deja constancia del mensaje saliente en la misma conversación. */
async function responder(
  conversationId: string,
  numero: string,
  texto: string,
  actor: "ventas" | "consola" = "ventas",
): Promise<void> {
  await enviarYGuardar(() => sendWhatsAppText(numero, texto), {
    conversationId,
    numero,
    direccion: "saliente",
    contenido: texto,
    adminActor: actor,
  });
}

async function escalarAAsesor(
  conversationId: string,
  numero: string,
  profileName?: string,
): Promise<void> {
  // Las dos mitades son independientes a propósito: si el envío por WhatsApp
  // falla, el asesor debe enterarse igual (y viceversa).
  const [aviso, correo] = await Promise.allSettled([
    responder(conversationId, numero, RESPUESTA_ASESOR),
    notifyAsesorRequest({ phone: numero, profileName }),
  ]);

  if (aviso.status === "rejected") logError("fallo al confirmar escalación", aviso.reason);
  if (correo.status === "rejected") logError("fallo al notificar asesor", correo.reason);
}

// ─── Solicitud formal ─────────────────────────────────────────────────────────

/**
 * Manda el ticket por correo. No lanza: que el correo falle no debe impedir
 * que el cliente reciba su respuesta — el mensaje ya quedó guardado en la base,
 * así que la solicitud es recuperable aunque el aviso se pierda.
 */
async function enviarTicketDeSolicitud(params: {
  deteccion: DeteccionSolicitud;
  numero: string;
  profileName?: string;
  cliente: ClienteContexto | null;
  mediaId?: string;
  historial: StoredMessage[];
}): Promise<void> {
  try {
    await enviarTicket(construirTicket(params));
  } catch (err) {
    logError("fallo al enviar el ticket", err);
  }
}

// ─── Groq Agent (Feature Flag) ────────────────────────────────────────────────

/**
 * Agente de WhatsApp con herramientas (nombre histórico: nació con Groq).
 * Atiende a todos los contactos: conversa, califica, guarda el lead y registra
 * solicitudes. El modelo lo elige `callLLM` (Claude Haiku por defecto).
 */
export interface GroqAgentDependencies {
  callLLM: (params: LLMCreateParams, budget?: GroqCallBudget) => Promise<LLMResponse>;
  executeToolCall: (
    toolName: ToolName,
    toolInput: Record<string, unknown>,
  ) => Promise<ToolResult>;
  canonicalConversationId?: string;
  onProviderUsed?: (provider: ProviderType) => void;
}

export async function callGroqAgent(
  text: string,
  historial: StoredMessage[],
  numero: string,
  profileName?: string,
  dependencies: GroqAgentDependencies = { callLLM, executeToolCall },
): Promise<string> {
  const MAX_TOOL_ROUNDS = 3;
  const MAX_TOOL_RESULT_CHARS = 4000; // cabe el catálogo completo y un enlace de pago

  try {
    console.log(`[GROQ_AGENT] iniciando | numero=${numero.slice(0, 2)}***${numero.slice(-3)}`);

    // PREFLIGHT: consultar contexto del contacto
    console.log(`[GROQ_AGENT] preflight_context_lookup`);
    let contextResult: any = null;
    try {
      contextResult = await dependencies.executeToolCall("consultar_contexto_contacto", {
        numero,
        buscar_cliente: true,
        buscar_lead: true,
      } as unknown as Record<string, unknown>);
    } catch (err) {
      console.warn(`[GROQ_AGENT] preflight error`, err instanceof Error ? err.name : "error");
    }

    const esCliente = contextResult?.es_cliente || false;
    const esLead = contextResult?.es_lead || false;
    console.log(`[GROQ_AGENT] context es_cliente=${esCliente} es_lead=${esLead}`);

    const base =
      historial.length > 1
        ? `Conversación hasta ahora:\n${formatearHistorial(historial)}\n\nResponde al último mensaje del cliente.`
        : text || "(el cliente envió una imagen sin texto)";

    // Inicializar conversación
    const messages: LLMMessage[] = [];

    // Si el contexto existe, agregarlo como contexto inicial
    if (contextResult && (esCliente || esLead)) {
      const contextoObj: Record<string, unknown> = {
        es_cliente: contextResult.es_cliente,
        es_lead: contextResult.es_lead,
        cliente: contextResult.cliente ? { nombre_negocio: contextResult.cliente.nombre_negocio } : null,
        lead: contextResult.lead ? {
          lifecycle: contextResult.lead.lifecycle,
          stage: contextResult.lead.stage,
          high_intent: contextResult.lead.high_intent,
          nombre_empresa: contextResult.lead.nombre_empresa,
          problema_descrito: contextResult.lead.problema_descrito,
          resumen: contextResult.lead.resumen,
        } : null,
        llamadas_y_reuniones: contextResult.llamadas_y_reuniones,
        propuestas_activas: contextResult.propuestas_activas ?? [],
        requerimientos_abiertos: contextResult.requerimientos_abiertos ?? [],
        conversation_mode: contextResult.conversation_mode ?? "ai",
      };

      // High intent es una señal; qualified sigue siendo el stage comercial.
      if (contextResult.lead?.high_intent && !esCliente) {
        contextoObj.nota_importante =
          "El prospecto ya fue marcado con alta intención y el equipo fue notificado. NO vuelvas a ejecutar notificar_humano. Responde brevemente; el contexto ya fue preservado.";
      }

      messages.push({
        role: "user",
        // `base` lleva el historial del hilo: sin él, el agente olvidaba lo hablado desde el segundo mensaje.
        content: `[CONTEXTO PREVIO DEL CONTACTO]:\n${JSON.stringify(contextoObj).slice(0, 3000)}\n\n${base}`,
      });
    } else {
      messages.push({
        role: "user",
        content: base,
      });
    }

    const systemPrompt = [
      {
        type: "text",
        text: buildSystemPrompt(esCliente ? {
          numero_whatsapp: numero,
          nombre_negocio: contextResult?.lead?.nombre_empresa || contextResult?.cliente?.nombre_negocio || "Cliente Nasus",
          contexto_negocio: contextResult?.lead?.resumen || contextResult?.cliente?.contexto_negocio || "Cliente activo de Nasus",
        } : null, true),
        cache_control: { type: "ephemeral" },
      },
    ];

    let respuestaFinal = "";
    let ronda = 0;
    let consulto = false;
    const toolsEjecutados: string[] = [];
    const toolResults: Record<string, boolean> = {};
    let ultimoLeadInput: Record<string, unknown> | null = null;
    const canonicalContext = { numero, conversationId: dependencies.canonicalConversationId };
    // Un solo presupuesto de reintentos de Groq para TODO el mensaje: aunque
    // el loop de abajo haga varias rondas, nunca se disparan más de
    // GROQ_MAX_ATTEMPTS_PER_MESSAGE llamadas reales a Groq en total.
    const groqBudget = createGroqCallBudget();

    const persistirLead = async (
      input: Record<string, unknown>,
      scope: "tool" | "fallback",
    ): Promise<boolean> => {
      const trustedInput = bindCanonicalToolInput("guardar_actualizar_lead", input, canonicalContext);
      const result = await dependencies.executeToolCall("guardar_actualizar_lead", trustedInput);
      const exito = "exito" in result && result.exito === true;
      toolResults.guardar_actualizar_lead = exito;
      const leadId = "lead_id" in result ? result.lead_id : "";
      console.log(
        `[GROQ_AGENT] lead_persist scope=${scope} exito=${exito} stage=${String(trustedInput.stage ?? "unknown")} lead_id=${leadId || "none"}`,
      );
      return exito;
    };

    // Loop agentico: máximo 3 rondas
    while (ronda < MAX_TOOL_ROUNDS) {
      ronda++;
      console.log(`[GROQ_AGENT] round=${ronda} tool_choice=auto`);

      const response = await dependencies.callLLM({
        model: WHATSAPP_MODEL,
        feature: "whatsapp_agente",
        max_tokens: WHATSAPP_MAX_TOKENS,
        system: systemPrompt as any,
        messages,
        // Última vuelta después de una consulta: solo queda contestar con lo que ya se sabe.
        ...(consulto && ronda === MAX_TOOL_ROUNDS ? {} : { tools: ALL_TOOLS, tool_choice: { type: "auto" as const } }),
      }, groqBudget);
      dependencies.onProviderUsed?.(response.usedProvider);

      if (!response.content || response.content.length === 0) {
        console.log(`[GROQ_AGENT] round=${ronda} empty_response breaking`);
        break;
      }

      let hasToolCalls = false;
      const toolCallsThisRound: Array<{ id: string; name: string; input: Record<string, unknown> }> = [];

      // Procesar bloques de respuesta
      for (const block of response.content) {
        if (block.type === "text") {
          respuestaFinal += block.text + " ";
          // Solo el largo: el contenido de los mensajes nunca va a consola.
          console.log(`[GROQ_AGENT] round=${ronda} text_length=${block.text.length}`);
        }

        if (block.type === "tool_use") {
          hasToolCalls = true;
          toolCallsThisRound.push({
            id: block.id,
            name: block.name,
            input: block.input,
          });
          console.log(`[GROQ_AGENT] round=${ronda} tool_requested=${block.name}`);
        }
      }

      // Ejecutar tools de esta ronda
      if (hasToolCalls) {
        messages.push({
          role: "assistant",
          content: toolCallsThisRound
            .map((tc) => `[tool_use: ${tc.name}]`)
            .join(" "),
        });

        const toolResultsContent: string[] = [];

        // Persistencia primero: una notificación humana nunca debe adelantarse
        // al lead aunque el modelo devuelva las tools en otro orden.
        toolCallsThisRound.sort((a, b) => {
          if (a.name === "guardar_actualizar_lead") return -1;
          if (b.name === "guardar_actualizar_lead") return 1;
          return 0;
        });

        for (const toolCall of toolCallsThisRound) {
          try {
            toolsEjecutados.push(toolCall.name);
            let result: ToolResult;
            const trustedInput = bindCanonicalToolInput(toolCall.name as ToolName, toolCall.input, canonicalContext);

            if (toolCall.name === "guardar_actualizar_lead") {
              ultimoLeadInput = trustedInput;
              const exito = await persistirLead(trustedInput, "tool");
              result = {
                exito,
                lead_id: "",
                operacion: "actualizado",
                mensaje: exito ? "Lead persistido" : "No se pudo persistir el lead",
              };
            } else {
              if (
                toolCall.name === "notificar_humano" &&
                !esCliente &&
                toolResults.guardar_actualizar_lead !== true
              ) {
                const inputGarantia: Record<string, unknown> = ultimoLeadInput ?? {
                  numero,
                  nombre_contacto: profileName,
                  stage: "qualified",
                  requiere_humano: true,
                  razon_handoff: "Notificación humana solicitada por el agente",
                  problema_descrito: text?.slice(0, 150) || "Prospecto nuevo",
                };
                ultimoLeadInput = inputGarantia;
                const persisted = await persistirLead(inputGarantia, "fallback");
                if (!persisted) {
                  result = {
                    exito: false,
                    mensaje: "Notificación bloqueada: el lead no fue persistido",
                    email_enviado: false,
                    motivo_fallo: "lead_persistence_required",
                  };
                } else {
                  result = await dependencies.executeToolCall(
                    toolCall.name as ToolName,
                    trustedInput,
                  );
                }
              } else {
                result = await dependencies.executeToolCall(
                  toolCall.name as ToolName,
                  trustedInput,
                );
              }
            }
            // Las consultas no traen `exito`: cuentan como buenas salvo que lo nieguen.
            const exito = (result as { exito?: boolean })?.exito !== false;
            toolResults[toolCall.name] = exito;

            const resultStr = JSON.stringify(result).slice(0, MAX_TOOL_RESULT_CHARS);
            console.log(`[GROQ_AGENT] round=${ronda} tool=${toolCall.name} exito=${exito}`);
            toolResultsContent.push(
              `[${toolCall.id}] ${toolCall.name}: ${exito ? "✓" : "✗"} ${resultStr}`
            );
          } catch (toolErr) {
            toolResults[toolCall.name] = false;
            console.error(`[GROQ_AGENT] round=${ronda} tool=${toolCall.name} error`);
            toolResultsContent.push(
              `[${toolCall.id}] ${toolCall.name}: error`
            );
          }
        }

        messages.push({
          role: "user",
          content: `Tool results:\n${toolResultsContent.join("\n")}`,
        });

        // «Voy a consultar…» junto con una consulta es un anuncio, no la respuesta: falta usar el resultado.
        if (toolCallsThisRound.some((t) => /^(consultar|recuperar)_/.test(t.name))) {
          consulto = true;
          respuestaFinal = "";
          continue;
        }

        if (respuestaFinal.trim()) {
          console.log(`[GROQ_AGENT] round=${ronda} breaking: texto obtenido`);
          break;
        }
      } else {
        console.log(`[GROQ_AGENT] round=${ronda} breaking: sin tool calls`);
        break;
      }
    }

    // Fallback determinista basado en éxito real, no en que Groq haya pedido la tool.
    if (!esCliente && toolResults.guardar_actualizar_lead !== true) {
      console.log(`[GROQ_AGENT] fallback_persist_lead`);
      try {
        const fallbackInput = ultimoLeadInput ?? {
          numero,
          nombre_contacto: profileName,
          stage: contextResult?.lead?.stage ?? "exploring",
          ...(!esLead
            ? { problema_descrito: text?.slice(0, 150) || "Prospecto nuevo" }
            : {}),
        };
        await persistirLead(fallbackInput, "fallback");
      } catch (err) {
        console.error(`[GROQ_AGENT] fallback_persist error`, err instanceof Error ? err.name : "error");
      }
    }

    const guardoLead = toolResults["guardar_actualizar_lead"] === true;
    console.log(
      `[GROQ_AGENT] completed rounds=${ronda} tools=${toolsEjecutados.length} lead_updated=${guardoLead} text_length=${respuestaFinal.trim().length}`
    );

    // Si no hay respuesta o es razonamiento interno, generar fallback
    let finalResponse = respuestaFinal.trim();

    if (!finalResponse || isInternalReasoning(finalResponse)) {
      console.log(`[GROQ_AGENT] respuesta_invalid sanitizing`);

      if (esCliente) {
        finalResponse = "Claro, ¿me cuentas un poco más de lo que necesitas?";
      } else if (!esLead) {
        // Contacto nuevo: primero sabe quién es Nasus y luego se le pregunta.
        finalResponse = "¡Claro! Somos Nasus: tenemos un asistente por WhatsApp que lleva inventario, ventas, cobros y citas, y también hacemos páginas web y automatizaciones a la medida. ¿Qué estás buscando resolver?";
      } else {
        finalResponse = "Gracias por compartir eso. Cuéntame más: ¿qué es lo que estás buscando resolver?";
      }
    }

    console.log(`[GROQ_AGENT] final_response_ready`);
    return finalResponse;
  } catch (err) {
    logError("groq_agent error", err);
    throw err;
  }
}

// ─── Respuesta de Claude ──────────────────────────────────────────────────────

/**
 * Instrucción que se añade cuando la detección encontró una solicitud formal,
 * para que el acuse salga dentro de la misma respuesta y no como un segundo
 * mensaje. Va como nota interna: describe qué comunicar, no el texto literal.
 */
const NOTA_ACUSE =
  "NOTA INTERNA (no la menciones ni la cites): lo que pide el cliente ya quedó registrado " +
  "como solicitud y el equipo le va a dar seguimiento. Incorpora eso de forma natural en tu " +
  "respuesta, en una sola oración y con tus propias palabras. No suenes a ticket automático, " +
  "no des fechas ni prometas tiempos de entrega.";

async function responderConClaude(
  text: string,
  historial: StoredMessage[],
  cliente: ClienteContexto | null,
  deteccion: DeteccionSolicitud | null,
): Promise<string> {
  const message = text.length > MAX_MESSAGE_CHARS ? text.slice(0, MAX_MESSAGE_CHARS) : text;

  // El historial ya incluye el mensaje actual (se guardó antes de leerlo), así
  // que se manda como contexto del hilo y no se repite aparte.
  const base =
    historial.length > 1
      ? `Conversación hasta ahora:\n${formatearHistorial(historial)}\n\nResponde al último mensaje del cliente.`
      : message || "(el cliente envió una imagen sin texto)";

  const contenido = deteccion ? `${base}\n\n${NOTA_ACUSE}` : base;

  const response = await getAnthropic().messages.create({
    model: WHATSAPP_MODEL,
    max_tokens: WHATSAPP_MAX_TOKENS,
    // Haiku 5.5 piensa por defecto; aquí no hace falta y agrega latencia.
    thinking: { type: "disabled" },
    // En modo demo el prompt es idéntico byte a byte al del asistente de voz,
    // así que comparte la caché con /api/assistant. En modo cliente la caché
    // se comparte entre los mensajes de ese mismo cliente.
    system: [
      {
        type: "text",
        text: buildSystemPrompt(cliente),
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [{ role: "user", content: contenido }],
  });
  registrarConsumo({ provider: "anthropic", model: WHATSAPP_MODEL, feature: "whatsapp_claude", ...usoAnthropic(response.usage) });

  const out = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join(" ")
    .trim();

  if (!out) throw new Error("claude_empty_response");
  return out;
}
