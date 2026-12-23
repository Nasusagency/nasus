import "server-only";
import { listarArticulos } from "@/lib/articulos/store";
import type { Articulo } from "@/lib/articulos/core";
import { permitirUso } from "@/lib/seguridad/limites";
import { sendWhatsAppText } from "@/lib/whatsapp/client";
import { enviarYGuardar } from "@/lib/whatsapp/entrega-store";
import { ensureConversation, saveMessage } from "@/lib/whatsapp/store";
import {
  elegirArticulo, nombraNota, notaDeAnuncio, esAcuse, esDeOtraRuta, esSalir, masReciente, nombraTema, pideNoticiero, SESION_CORTA_MS, SESION_MS, TEXTO_BAJA_FALLO, TEXTO_SALIDA, TEXTO_SOLO_TEXTO, TEXTO_YA_FUERA,
  textoNota, textoRespuesta, traeMas,
} from "./core";
import { pasosDe, pedirIa } from "./ia";
import * as store from "./store";

/** Llamadas a la IA por persona al día. Pasado el tope se contesta con lo que ya trae la nota. */
const IA_POR_DIA = 25;
/** Respuestas por persona cada hora: freno a un bucle entre dos contestadores automáticos. */
const RESPUESTAS_POR_HORA = 20;

export interface Entrada {
  from: string; text: string; messageId: string; conversationId: string;
  /** Trae audio, foto, video o documento. */
  conMedia: boolean; mediaId?: string; mediaMime?: string;
  /** Usa Nasus Assistant o es del equipo: fuera de un pedido claro, sus mensajes son de ahí. */
  especial: () => Promise<boolean>;
  /** Una persona tomó el hilo (o lo pausó): nadie automático contesta. */
  enManos: () => Promise<boolean>;
  /** Sin plática en curso, sin ser cliente ni prospecto, y sin venir de un botón o anuncio de otra cosa. */
  libre: () => Promise<boolean>;
  /** Título, texto y campaña del anuncio de Meta que tocó, si llegó por uno. */
  anuncio?: () => Promise<string | null>;
}

/** ¿El anuncio (o lo que escribió quien lo tocó) es de una nota del blog? Los de otra cosa son de ventas o del Assistant. */
export const anuncioDeNota = (titulo: string | null | undefined, texto: string): boolean => {
  const articulos = listarArticulos();
  return !!((titulo && notaDeAnuncio(titulo, articulos)) || nombraNota(texto, articulos));
};

/**
 * Ruta del noticiero en el 1602. Devuelve true si el mensaje quedó atendido aquí; false = sigue el flujo de siempre
 * (ventas, Assistant o consola). Nunca lanza: si algo falla antes de contestar, el mensaje no se pierde.
 */
export async function atenderNoticiero(m: Entrada): Promise<boolean> {
  let contestado = false;
  try {
    const salir = !!m.text && esSalir(m.text);
    const [s, ajustes] = await Promise.all([store.suscriptorDe(m.from), store.leerAjustes()]);
    const enSesion = !!s && s.estado === "activo" && !!s.sesion_hasta && Date.parse(s.sesion_hasta) > Date.now();
    const articulos = m.text ? listarArticulos() : [];
    // Tocó el anuncio de una nota: cualquier primer mensaje («info», «hola») es pedir esa.
    const anuncio = m.text && m.anuncio && ajustes.activo && !enSesion && !salir && !esDeOtraRuta(m.text) ? await m.anuncio() : null;
    const anunciada = anuncio ? notaDeAnuncio(anuncio, articulos) : null;
    // «mirofish» a secas, sin decir «noticia», también es pedir esa nota; ya en plática, es una pregunta sobre ella.
    const pide = !m.text ? null : pideNoticiero(m.text)
      ?? (!enSesion && !salir && !esDeOtraRuta(m.text) && (anunciada || nombraNota(m.text, articulos)) ? "generico" as const : null);
    // Quien ya está en la lista siempre puede salir, aunque el noticiero esté apagado o una persona tenga el hilo.
    if (!s && (!ajustes.activo || !pide)) return false;

    const guardar = async () => {
      await saveMessage({ conversationId: m.conversationId, numero: m.from, direccion: "entrante", contenido: m.text || null, mediaId: m.mediaId, mediaMime: m.mediaMime, messageId: m.messageId, senderType: "contact", adminActor: "noticiero" });
      await ensureConversation(m.conversationId, m.from);
    };
    const contestar = async (texto: string) => {
      await guardar();
      contestado = true;
      await enviarYGuardar(() => sendWhatsAppText(m.from, texto), { conversationId: m.conversationId, numero: m.from, direccion: "saliente", contenido: texto, senderType: "ai", adminActor: "noticiero" });
    };
    // Nunca se confirma una baja que no quedó guardada.
    const irse = async (id: string) => { await contestar(await store.darBaja(id).then(() => TEXTO_SALIDA, () => TEXTO_BAJA_FALLO)); return true; };

    if (salir && s) {
      if (s.estado === "activo") return await irse(s.id);
      // Ya estaba fuera: solo se le repite si es lo último que habló aquí; si no, es una baja de otra cosa.
      if (/^\s*salir\s*[.!]*\s*$/i.test(m.text)) { await contestar(TEXTO_YA_FUERA); return true; }
      return false;
    }
    if (!ajustes.activo) return false;

    if (!pide && !enSesion) return false;
    if (m.text && esDeOtraRuta(m.text)) return false;
    if (await m.enManos()) return false;
    const especial = await m.especial();
    if (pide === "generico" && !enSesion && (especial || !(await m.libre()))) return false;

    if (!(await permitirUso("noticiero", m.from, RESPUESTAS_POR_HORA, 3_600_000))) { if (especial) return false; await guardar(); return true; }

    if (!m.text) {
      if (especial) return false;
      if (m.conMedia) await contestar(TEXTO_SOLO_TEXTO); else await guardar(); // sticker o reacción: no hace falta contestar
      return true;
    }
    if (!pide && esAcuse(m.text)) { if (especial) return false; await guardar(); return true; }

    const reciente = masReciente(articulos);
    if (!reciente) return false;
    const nombrada = nombraNota(m.text, articulos) ?? anunciada ?? elegirArticulo(m.text, articulos);
    const previa = articulos.find((a) => a.slug === s?.ultima_nota);
    let nota: Articulo = nombrada ?? (pide ? reciente : previa ?? reciente);
    let giro = s?.giro ?? null, pasos: string[] | null = null, sinNota = false;
    const sesion = () => new Date(Date.now() + (especial ? SESION_CORTA_MS : SESION_MS)).toISOString();

    // La IA lee el mensaje solo si trae algo más que el pedido: su giro, una pregunta o algo que es para otra ruta.
    const conTema = !!pide && !nombrada && nombraTema(m.text);
    const leer = !pide || conTema || traeMas(m.text, !!anunciada);
    let conIa = await permitirUso("noticiero-ia", m.from, IA_POR_DIA, 86_400_000);
    if (leer && conIa) {
      const r = await pedirIa({ actual: nota, articulos, texto: m.text, giro, historial: s ? await store.historial(m.conversationId) : [] });
      if (!r) { if (!pide) return false; conIa = false; } // sin IA, una pregunta la contesta el flujo de siempre
      else {
        if (r.accion === "otro") { if (enSesion) await store.anotar(s!.id, { sesion_hasta: null }); return false; }
        if (r.accion === "salir") return s?.estado === "activo" ? await irse(s.id) : false;
        if (r.giro) giro = r.giro;
        const otra = !nombrada && r.slug && r.slug !== nota.slug ? articulos.find((a) => a.slug === r.slug) : undefined;
        if (otra) nota = otra;
        else {
          pasos = r.pasos;
          sinNota = conTema && r.sinNota;
          if (!pide && (r.accion === "nada" || (r.accion === "responder" && r.respuesta))) {
            if (r.accion === "nada") { if (especial) return false; await guardar(); }
            else await contestar(textoRespuesta(r.respuesta, r.pasos));
            await store.anotar(s!.id, { giro, sesion_hasta: sesion() });
            return true;
          }
        }
      }
    } else if (!pide) return false;

    if (!pasos?.length) pasos = conIa ? await pasosDe(nota, giro) : nota.pasos;
    const { s: lista, nuevo } = await store.registrar(m.from, s, { texto: m.text, nota: nota.slug });
    await contestar(textoNota({ articulo: nota, pasos, nuevo, diario: ajustes.diario && ajustes.plantilla, generico: !nombrada, sinNota, conoceGiro: !!giro, anuncio: !!anunciada && nota.slug === anunciada.slug }));
    await Promise.all([store.anotar(lista.id, { ultima_nota: nota.slug, giro, sesion_hasta: sesion() }), store.notaEnviada(lista.id, nota.slug)]);
    return true;
  } catch (err) {
    console.error("[noticiero]", err instanceof Error ? err.message.slice(0, 60) : "error");
    return contestado;
  }
}
