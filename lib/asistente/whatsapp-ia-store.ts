import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { getAnthropic } from "@/lib/anthropic/client";
import { CLAUDE_HAIKU_MODEL } from "@/lib/llm/provider";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import * as store from "./store";
import { calcularStock } from "./core";
import { moduloActivo } from "./modulos";
import { estadoPresupuesto } from "./presupuesto";
import { gastoMesMxn } from "./esquema-store";
import { enviarTextoAsistente as sendWhatsAppText } from "./enviar";
import type { MensajeCliente } from "./whatsapp-propio";
import {
  ESQUEMA_IA, PAUSA_PERSONA_MS, PROMPT_IA, catalogo, historial, interpretarSalida, mensajeContexto, motivoNoResponde, textoAvisoAyuda,
} from "./whatsapp-ia";
import { enlaceBandeja, enviarDesdeNegocio, listarMensajes, pausaDe, pausarContacto, type Cuenta } from "./whatsapp-propio-store";

/**
 * Tu WhatsApp, fase 2: el asistente contesta a un cliente del negocio. Corre en `after()` del webhook.
 * Nunca lanza hacia el webhook; errores solo con código; nunca el texto ni el número en consola.
 */

const ESPERA_RAFAGA_MS = 4_000;

function db() {
  const c = createServiceClient();
  if (!c) throw new Error("asistente_sin_base");
  return c;
}

const vigente = (e: store.Espacio, ahora = Date.now()) =>
  e.estado !== "vencido" && !(e.estado === "prueba" && e.mp_estado !== "authorized" && Date.parse(e.prueba_vence_at) <= ahora);

/**
 * «respondio»: la IA contestó. «ayuda»: contestó y pidió a una persona (ya se avisó al dueño).
 * «omitido»: llegó otro mensaje del mismo cliente justo después; contesta ese. «no»: no contestó (avisa el flujo normal).
 */
export async function contestarConIa(c: Cuenta, m: MensajeCliente): Promise<"respondio" | "ayuda" | "omitido" | "no"> {
  try {
    // Ráfaga: si el cliente manda varios mensajes seguidos, se contesta una sola vez, al último.
    if (m.tipo === "texto") {
      await new Promise((r) => setTimeout(r, ESPERA_RAFAGA_MS));
      const { data: ultimo } = await db().from("asistente_wa_mensajes").select("wa_message_id").eq("espacio_id", c.espacio_id).eq("contacto", m.from).eq("direccion", "entrante")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (ultimo?.wa_message_id && ultimo.wa_message_id !== m.messageId) return "omitido";
    }

    const espacio = await store.getEspacio(c.espacio_id);
    const haceUnaHora = new Date(Date.now() - 3_600_000).toISOString(), hace24 = new Date(Date.now() - 86_400_000).toISOString();
    const [pausa, hoy, hora, gasto] = await Promise.all([
      pausaDe(c.espacio_id, m.from),
      db().from("ai_usage_log").select("id", { count: "exact", head: true }).eq("cliente", c.espacio_id).eq("feature", "asistente_wa_ia").gte("ts", hace24).then((r) => r.error ? Infinity : r.count ?? 0),
      db().from("asistente_wa_mensajes").select("id", { count: "exact", head: true }).eq("espacio_id", c.espacio_id).eq("contacto", m.from).eq("enviado_por", "ia").gte("created_at", haceUnaHora).then((r) => r.error ? Infinity : r.count ?? 0),
      gastoMesMxn(c.espacio_id).catch(() => 0),
    ]);
    const motivo = motivoNoResponde({
      iaActiva: c.ia_activa, moduloActivo: moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio"), vigente: vigente(espacio),
      pausadaHasta: pausa.hasta, tipo: m.tipo, respuestasHoyEspacio: hoy, respuestasHoraContacto: hora,
      presupuestoOk: estadoPresupuesto(espacio.plan, gasto) !== "tope",
    });
    if (motivo) return "no";

    const [productos, movs, hilo] = await Promise.all([store.listarProductos(c.espacio_id), store.listarMovimientos(c.espacio_id), listarMensajes(c.espacio_id, m.from)]);
    const contexto = mensajeContexto({
      negocio: espacio.nombre, sector: espacio.sector, instrucciones: c.ia_instrucciones,
      catalogo: catalogo(calcularStock(productos, movs), c.ia_precios),
      historial: historial([...hilo].reverse()),
    });
    const res = await getAnthropic().messages.create({
      model: CLAUDE_HAIKU_MODEL, max_tokens: 500, thinking: { type: "disabled" }, system: PROMPT_IA,
      messages: [{ role: "user", content: contexto }],
      output_config: { format: { type: "json_schema", schema: ESQUEMA_IA } },
    });
    registrarConsumo({ provider: "anthropic", model: CLAUDE_HAIKU_MODEL, feature: "asistente_wa_ia", ...usoAnthropic(res.usage), cliente: c.espacio_id });
    if ((res.stop_reason as string) === "refusal" || res.stop_reason === "max_tokens") return "no";
    const salida = interpretarSalida(res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join(""));
    if (!salida) return "no";

    // Si una persona respondió mientras la IA pensaba, la IA no se mete.
    const otra = await pausaDe(c.espacio_id, m.from);
    if (otra.hasta && Date.parse(otra.hasta) > Date.now()) return "no";
    if (await enviarDesdeNegocio(c, m.from, salida.respuesta, "ia")) return "no";
    if (!salida.pasarAPersona) return "respondio";

    await pausarContacto(c.espacio_id, m.from, PAUSA_PERSONA_MS, "ayuda").catch(() => null);
    const { data: dueno } = await db().from("asistente_miembros").select("numero,contexto_at").eq("espacio_id", c.espacio_id).eq("rol", "dueno").maybeSingle();
    // Por el 1602 solo dentro de la ventana de 23 h del dueño; si no, lo ve en su bandeja.
    if (dueno?.numero && dueno.contexto_at && Date.now() - Date.parse(dueno.contexto_at) < 23 * 3_600_000) {
      await sendWhatsAppText(dueno.numero, textoAvisoAyuda(m.nombre, salida.motivo, enlaceBandeja(espacio.token))).catch(() => null);
    }
    return "ayuda";
  } catch (err) {
    console.error("[asistente/wa-ia] contestar", err instanceof Error ? err.message.slice(0, 40) : "error");
    return "no";
  }
}
