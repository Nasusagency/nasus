import "server-only";
import { listarArticulos } from "@/lib/articulos/store";
import { estadoEspacioDe } from "@/lib/asistente/agente";
import { sendWhatsAppTemplate, sendWhatsAppText } from "@/lib/whatsapp/client";
import { codigoDeError } from "@/lib/whatsapp/entrega";
import { enviarYGuardar } from "@/lib/whatsapp/entrega-store";
import { ensureConversation, getConversationMode, resolveConversationId, tieneHistorial } from "@/lib/whatsapp/store";
import { shouldAutoRespond } from "@/lib/whatsapp/conversation-policy";
import { DIAS_VIGENTE, hoyMexico, notaDelDia, PLANTILLA_DIARIA, SESION_MS, textoDiario, variablesDiario } from "./core";
import { pasosDe } from "./ia";
import * as store from "./store";

const A_LA_VEZ = 5, TOPE_POR_CORRIDA = 1000;

export interface Corrida { enviados: number; fallidos: number; sin_ventana: number; sin_nota: number; pendientes: number }

/**
 * Resumen diario: la nota más reciente que cada quien no haya recibido, a lo más una al día. Dentro de las 24 h desde su
 * último mensaje sale como texto; fuera, con la plantilla de Meta (cuesta) solo si está encendida. Sin nota nueva, nada.
 */
export async function correrDiario(ahora = new Date(), limiteMs = 240_000): Promise<Corrida | null> {
  const ajustes = await store.leerAjustes();
  if (!ajustes.activo || !ajustes.diario) return null;
  const fin = Date.now() + limiteMs, hoy = hoyMexico(ahora), articulos = listarArticulos();
  const [gente, envios, ventana] = await Promise.all([store.activos(), store.enviosDesde(new Date(ahora.getTime() - (DIAS_VIGENTE + 2) * 86_400_000)), store.conVentanaAbierta()]);
  const recibidas = new Map<string, Set<string>>(), yaHoy = new Set<string>();
  for (const e of envios) {
    (recibidas.get(e.suscriptor_id) ?? recibidas.set(e.suscriptor_id, new Set()).get(e.suscriptor_id)!).add(e.nota);
    if (hoyMexico(new Date(e.created_at)) === hoy) yaHoy.add(e.suscriptor_id);
  }
  const r: Corrida = { enviados: 0, fallidos: 0, sin_ventana: 0, sin_nota: 0, pendientes: 0 };
  // Los pasos generales de cada nota se piden una sola vez por corrida.
  const generales = new Map<string, Promise<string[]>>();
  const cola = gente.flatMap((s) => {
    if (yaHoy.has(s.id)) return [];
    const nota = notaDelDia(articulos, recibidas.get(s.id) ?? new Set(), hoy);
    if (!nota) { r.sin_nota++; return []; }
    const abierta = ventana.has(s.wa_id);
    if (!abierta && !ajustes.plantilla) { r.sin_ventana++; return []; }
    return [{ s, nota, abierta }];
  });
  r.pendientes = Math.max(0, cola.length - TOPE_POR_CORRIDA);
  cola.length = Math.min(cola.length, TOPE_POR_CORRIDA);

  await Promise.all(Array.from({ length: A_LA_VEZ }, async () => {
    for (let x = cola.shift(); x; x = cola.shift()) {
      if (Date.now() > fin) { r.pendientes++; continue; }
      const { s, nota, abierta } = x;
      try {
        const conv = await resolveConversationId(s.wa_id);
        if (!shouldAutoRespond(await getConversationMode(conv, s.wa_id))) continue; // lo atiende una persona
        // Con otra plática abierta (ventas, su asistente) la nota sale, pero lo que conteste sigue siendo de esa plática.
        const ocupado = await tieneHistorial(conv);
        const pasos = s.giro ? await pasosDe(nota, s.giro) : await (generales.get(nota.slug) ?? generales.set(nota.slug, pasosDe(nota, null)).get(nota.slug)!);
        const envio = await store.apartarEnvio(s.id, nota.slug, abierta ? "texto" : "plantilla");
        if (!envio) continue;
        const vars = variablesDiario(nota, pasos), texto = abierta ? textoDiario(nota, pasos) : `[Plantilla ${PLANTILLA_DIARIA.nombre}] ${vars.join(" · ")}`;
        try {
          await enviarYGuardar(() => abierta ? sendWhatsAppText(s.wa_id, texto) : sendWhatsAppTemplate(s.wa_id, PLANTILLA_DIARIA.nombre, PLANTILLA_DIARIA.idioma, vars),
            { conversationId: conv, numero: s.wa_id, direccion: "saliente", contenido: texto, senderType: "ai", adminActor: "noticiero" });
        } catch (err) {
          r.fallidos++;
          const codigo = codigoDeError(err).error;
          await store.envioFallido(envio, codigo);
          if (/131050/.test(codigo)) await store.darBaja(s.id); // apagó los mensajes promocionales en WhatsApp: es una baja
          continue;
        }
        r.enviados++;
        await ensureConversation(conv, s.wa_id);
        const especial = ocupado || await estadoEspacioDe(s.wa_id).then((e) => e !== null, () => true);
        await store.anotar(s.id, { ultima_nota: nota.slug, ...(especial ? {} : { sesion_hasta: new Date(Date.now() + SESION_MS).toISOString() }) });
      } catch (err) {
        r.fallidos++;
        console.error("[noticiero/diario]", err instanceof Error ? err.message.slice(0, 60) : "error");
      }
    }
  }));
  return r;
}
