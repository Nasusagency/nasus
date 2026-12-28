import "server-only";
import { ACCESO_MINUTOS, cerrarSesiones, crearEnlaceAcceso } from "./sesion";

import { callLLM, createGroqCallBudget, CLAUDE_HAIKU_MODEL } from "@/lib/llm/provider";
import type { LLMContentBlock, LLMToolUseBlock } from "@/lib/llm/provider";
import { PROMPT_AGENTE, PROMPT_ANUNCIOS, PROMPT_ARTICULOS, PROMPT_AUTOMATIZACIONES, PROMPT_DIRECTORIO, PROMPT_INVENTARIO_AVANZADO, PROMPT_LEADS, PROMPT_OPINION, PROMPT_PEDIDOS } from "./herramientas";
import { elegirPedido, formatearPedidos, MENSAJES_PEDIDO, NOMBRE_ESTADO, ordenarPedidos, restaPedido, resumenLineas, validarPedido } from "./pedidos";
import { cambiarPedido, crearPedido, listarPedidos } from "./pedidos-store";
import { MENSAJES_CAJA } from "./caja";
import { DIAS_ANUNCIOS, desdeHace, formatearAnuncios, resumirAnuncios } from "./anuncios";
import { cuentasAnuncios, listarMetricas } from "./anuncios-sync";
import { esRespuestaArticulo, limpiarPedido } from "./articulos";
import * as articulos from "./articulos-store";
import * as automatizaciones from "./automatizaciones-store";
import { formatearLista, textoConfirmarAutomatizacion, type EventoRegistro } from "./automatizaciones";
import { analizarInventario, calcularMargenes, formatearMargenes, formatearReorden, fmtPorcentaje, limpiarDatosBase } from "./inventario-avanzado";
import { MAX_CONTACTOS, buscarFichas, calcularFichas, esTipoContacto, etiquetaTipo, fichasPorProducto, formatearDirectorio, formatearFicha, limpiarNombre, limpiarNota } from "./directorio";
import { sendWhatsAppText } from "@/lib/whatsapp/client";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import {
  LLAMADAS_DIA_MAX, PRODUCTOS_POR_PLAN, MIEMBROS_POR_PLAN, PALABRA_ALTA_DEFAULT,
  TEXTO_ALTA_NO_ENTENDI, TEXTO_CLAVE_AYUDA, CLAVE_MAX, CLAVE_MIN, parseComandoClave, TEXTO_PREGUNTA_REGISTRO, respuestaAltaValida, textoPreguntaNegocio,
  calcularSaldos, calcularStock, ahoraMXTexto, fmtCantidad, fmtMonto, formatearFechaMX, MAX_RECORDATORIOS_PENDIENTES, parseFechaRecordatorio, canonicoNumero, esAyuda, esCancelarMembresia, esPagar, esCerrarSesiones, esEntrar, esReactivar, esDeshacer, esPalabraAlta, esTablero, evaluarPrueba,
  fechaMX, formatearDeudas, formatearRegistro, formatearResumen, formatearStock, formatearFaltantes, normalizar, rangoPeriodo,
  recortarContexto, sanitizarMovimientos, textoAyuda, textoBienvenida, textoBienvenidaRapida, textoBloqueo, NOMBRE_PROVISIONAL, parseNombreNegocio,
  type LineaRegistro, type Turno,
} from "./core";
import * as store from "./store";
import { metodosPago } from "./suscripcion";
import { cancelarMembresia, responderPagar } from "./membresia-store";
import { hashClave } from "./clave";
import { NADA_EN_FOTO, descargarMedia, leerImagen, transcribirAudio } from "./media";
import { esDeshacerImportacion, formatoArchivo, MAX_BYTES as MAX_BYTES_IMPORT, PLANTILLAS, textoResumen } from "./importar";
import { analizar, deshacerImportacion, ErrorImport, importar, leerArchivo, tiposPermitidos } from "./importar-store";
import type { Espacio, Miembro } from "./store";
import { codigoEnTexto, limpiarEntrada } from "@/lib/simulador/core";
import { ligarSimulacion, simulacionSuelta, type Simulacion } from "@/lib/simulador/store";
import { QUE_REGISTRAR_GIRO, esIntencionPrueba, esTextoPrueba, giroDePalabraAlta, type Giro } from "./giro";
import { nombreEmpresaSiVacio, sincronizarLead } from "./crm";
import { giroDe, leerPerfil, planDeTexto, promptPerfil, textoBienvenidaPerfil } from "./perfil";
import { aplicarPerfil, perfilar } from "./perfil-ia";
import { PROMPT_ADMIN, TEXTO_TABLAS_PRO, cambioPermitidoEnPlan, limitePersonalizarSemana, textoTopeSemana, esConfirmacion, esDeshacerCambio, herramientasPara, textoConfirmar, textoPersonalizacion } from "./administrador";
import { modulosActivos, moduloActivo, esModuloId, incluido, MODULOS } from "./modulos";
import { permitido, presupuestoMxn } from "./presupuesto";
import type { PlanId } from "./planes";
import { puede } from "./roles";
import * as publicaciones from "./publicaciones-store";
import * as anunciosWa from "./anuncios-whatsapp";
import { pausar as pausarCampanas } from "./anuncios-campanas";
import { esPausarAnuncios, pideAnunciar, respuestaAnuncio } from "./anuncios-crear";
import { ideaDelPie, pidePublicar, respuestaPublicacion } from "./publicaciones";
import { dispararPropuesta } from "./publicaciones-disparo";
import * as esquemaStore from "./esquema-store";
import { listarLeads } from "./leads-store";
import { armarTablero, formatearOpinion } from "./opinion";
import { listarOpiniones } from "./opinion-store";
import { formatearLeads } from "./leads";
import { buscarObjeto, campoFecha, camposActivos, formatearPorFecha, limpiarExtra, promptCamposPropios, resumenExtra, type EsquemaNegocio } from "./esquema";

/**
 * Nasus Assistant · Básica. El webhook de WhatsApp le pasa primero cada mensaje:
 * si el número es de un espacio (o escribe la palabra de alta) lo atiende y devuelve true;
 * si no, devuelve false y el flujo normal de Nasus sigue igual. Apagado por defecto.
 * Haiku solo decide qué herramienta usar; las respuestas las arma el código.
 */

const MAX_RESPUESTA = 3800;

export const asistenteActivo = () => process.env.ASISTENTE_ACTIVO === "true";
const palabraAlta = () => process.env.ASISTENTE_PALABRA_ALTA?.trim() || PALABRA_ALTA_DEFAULT;
const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
export const enlaceTablero = (token: string) => `${sitio()}/asistente/${token}`;

/** Enlace de pago fijo: solo si no hay forma de pagar en línea. */
const enlacePagoManual = () => metodosPago("basica").length ? undefined : process.env.ASISTENTE_ENLACE_PAGO?.trim() || undefined;

type Media = { id: string; mime: string };
type Documento = { id: string; mime: string; nombre: string };
/** Envía la respuesta. El webhook pasa uno que además la guarda en el inbox de Nasus. */
export type Enviar = (to: string, texto: string) => Promise<unknown>;

/** ¿Este número es del asistente (miembro de un espacio o con un alta en curso)? */
export async function esDelAsistente(from: string): Promise<boolean> {
  if (!asistenteActivo()) return false;
  const numero = canonicoNumero(from);
  if (!numero) return false;
  return !!(await store.getMiembro(numero)) || !!(await store.getAlta(numero));
}

/** Estado del espacio de este número (null = no es miembro de ninguno). */
export async function estadoEspacioDe(from: string): Promise<"prueba" | "activo" | "vencido" | null> {
  const numero = canonicoNumero(from);
  const miembro = numero ? await store.getMiembro(numero) : null;
  if (!miembro) return null;
  const e = await store.getEspacio(miembro.espacio_id);
  // «prueba» no cambia sola en la base al terminar: se mira también la fecha.
  if (e.estado === "prueba" && e.mp_estado !== "authorized" && new Date(e.prueba_vence_at).getTime() <= Date.now()) return "vencido";
  return e.estado === "activo" || e.estado === "vencido" ? e.estado : "prueba";
}

/** Pide que una persona de Nasus entre: quiere cotizar o contratar, o hablar con alguien. */
export type AvisarNasus = (tipo: "cotizar" | "persona", resumen: string) => Promise<unknown>;

/** UTMs del clic que trajo a la persona (sitio o anuncio). Se resuelve solo si empieza un alta nueva. */
type ResolverAtribucion = () => Promise<Record<string, string> | null>;

export async function manejarAsistente(input: { from: string; text: string; imagen?: Media; audio?: Media; video?: Media; documento?: Documento; enviar?: Enviar; atribucion?: ResolverAtribucion; desdeAsistente?: () => Promise<boolean>; primerContacto?: () => Promise<boolean>; sinDinero?: boolean; web?: boolean; avisarNasus?: AvisarNasus }): Promise<boolean> {
  if (!asistenteActivo()) return false;
  const enviar: Enviar = input.enviar ?? sendWhatsAppText;
  const numero = canonicoNumero(input.from);
  if (!numero) return false;

  const miembro = await store.getMiembro(numero);
  if (!miembro) {
    // En el alta solo sirve el audio (dictar el negocio). Nunca se transcribe a quien no está en el asistente.
    if (!input.text && input.audio && (await store.getAlta(numero))) {
      const dicho = await transcribirAudio(input.audio.id, input.audio.mime);
      if (!dicho) { await enviar(input.from, "No pude escuchar el audio. ¿Me lo escribes?"); return true; }
      return atenderAlta(input.from, numero, dicho, enviar, input.atribucion);
    }
    return atenderAlta(input.from, numero, input.text, enviar, input.atribucion, input.desdeAsistente, input.primerContacto);
  }

  let espacio = await store.getEspacio(miembro.espacio_id);
  // Prueba con tarjeta autorizada que ya terminó: el cobro ocurrió (o está en curso), el espacio pasa a activo.
  if (espacio.estado === "prueba" && espacio.mp_estado === "authorized" && new Date(espacio.prueba_vence_at).getTime() <= Date.now()) {
    await store.activarEspacio(espacio.id, null);
    espacio = await store.getEspacio(espacio.id);
  }
  const responder = (texto: string) => enviar(input.from, texto.slice(0, MAX_RESPUESTA));

  // «PAUSAR ANUNCIOS»: el botón de pánico. Va antes que todo (incluso con el módulo apagado o el espacio vencido).
  if (input.text && esPausarAnuncios(input.text)) {
    if (!puede(miembro.rol, "modulos")) { await responder("Solo el dueño o un encargado pueden pausar los anuncios."); return true; }
    const r = await pausarCampanas(espacio.id, null).catch(() => null);
    if (!r) await responder("No pude pausar ahora. Pausa desde tu tablero → Anuncios o desde el Administrador de anuncios de Meta.");
    else if (r.fallidas) await responder(`Pausé ${r.pausadas} y no pude pausar ${r.fallidas}. Pausa esa desde el Administrador de anuncios de Meta o tu tablero → Anuncios.`);
    else if (r.pausadas) await responder("Listo, todos tus anuncios hechos con Nasus quedaron en pausa. Para volver a encender uno, entra a tu tablero → Anuncios.");
    else await responder("No tienes anuncios hechos con Nasus en Meta.");
    return true;
  }

  // Contraseña del tablero: va antes que todo y nunca pasa por la IA ni se guarda en el contexto.
  const clave = input.text ? parseComandoClave(input.text) : null;
  if (clave) {
    if (miembro.rol !== "dueno") { await responder("Solo quien creó el espacio puede poner o quitar la contraseña del tablero."); return true; }
    if (clave.accion === "ayuda") { await responder(TEXTO_CLAVE_AYUDA); return true; }
    if (clave.accion === "invalida") { await responder(`La contraseña debe ir sin espacios y tener de ${CLAVE_MIN} a ${CLAVE_MAX} caracteres. Por ejemplo: «CONTRASEÑA tienda2026».`); return true; }
    if (clave.accion === "quitar") {
      await store.setClaveTablero(espacio.id, null);
      await responder("Listo, quité la contraseña. El tablero vuelve a abrirse solo con el enlace.");
      return true;
    }
    await store.setClaveTablero(espacio.id, hashClave(clave.clave));
    await responder(`Listo, tu tablero y tu Excel ahora piden contraseña: «${clave.clave}». En cada celular o compu se pone una sola vez y queda recordada. Si la cambias, se cierra en todos los dispositivos.\nTe recomiendo borrar tu mensaje con la contraseña de este chat.\n${enlaceTablero(espacio.token)}`);
    return true;
  }

  // PAGAR, cambiar de plan y CANCELAR MEMBRESÍA: antes de los topes de uso, para que nadie se quede sin poder pagar o irse.
  const membresia = async (t: string): Promise<boolean> => {
    const cancela = esCancelarMembresia(t);
    if (!cancela && !esPagar(t)) return false;
    if (miembro.rol !== "dueno") { await responder("Eso solo lo puede hacer el dueño, desde su WhatsApp."); return true; }
    await responder(await (cancela ? cancelarMembresia(espacio) : responderPagar(espacio, miembro.id, !!input.web)).catch((e) => {
      console.error("[asistente/membresia]", e instanceof Error ? e.message.split(" ")[0] : "error");
      return "No pude hacerlo ahora. Inténtalo de nuevo en unos minutos.";
    }));
    // Deja anotado que acaba de escribir: así le llega por aquí la confirmación de su pago.
    if (!input.web) await store.guardarContexto(miembro.id, store.contextoVigente(miembro)).catch(() => {});
    return true;
  };
  if (input.text && !input.imagen && !input.video && await membresia(input.text)) return true;

  // «Mi negocio se llama …» (solo el dueño): la prueba empieza sin preguntar el nombre; aquí se lo pone.
  const nuevoNombre = input.text && miembro.rol === "dueno" ? parseNombreNegocio(input.text, espacio.nombre === NOMBRE_PROVISIONAL) : null;
  if (nuevoNombre) {
    await store.renombrarEspacio(espacio.id, nuevoNombre);
    await nombreEmpresaSiVacio(numero, nuevoNombre);
    await responder(`Listo, tu negocio ahora se llama «${nuevoNombre}». Así sale en tu tablero, Excel y PDF.`);
    return true;
  }

  // Excel o CSV adjunto: se importa sin pasar por la IA. «DESHACER IMPORTACIÓN» lo revierte completo.
  if (input.documento) { await importarDocumento(espacio, miembro, numero, input.documento, responder); return true; }
  if (input.text && esDeshacerImportacion(input.text)) {
    if (!puede(miembro.rol, "importar")) { await responder("Solo el dueño o el encargado pueden deshacer una importación."); return true; }
    const r = await deshacerImportacion(espacio.id).catch(() => null);
    await responder(r ? `Listo, deshice la importación de ${PLANTILLAS[r.tipo].nombre.toLowerCase()}: anulé ${r.anulados} registros.` : "No encontré una importación de los últimos 7 días para deshacer.");
    return true;
  }

  // Anuncios por WhatsApp (módulo «anuncios», Pro Max, solo el dueño): foto con «anúnciala» → campaña EN PAUSA →
  // resumen → «ANUNCIAR» de esa misma persona en 30 min la enciende; «DESCARTAR» la borra.
  const respAnuncio = !input.imagen && !input.video && miembro.rol === "dueno" ? respuestaAnuncio(input.text) : null;
  if (respAnuncio) {
    const abierta = await anunciosWa.propuestaAnuncio(espacio.id, miembro.id).catch(() => null);
    if (abierta && respAnuncio === "descartar") {
      // «DESCARTAR» también responde a la publicación en redes y al artículo: gana lo más reciente.
      const [pub, art] = await Promise.all([
        puede(miembro.rol, "modulos") && moduloActivo(espacio.plan, espacio.modulos, "redes") ? publicaciones.propuestaWhatsapp(espacio.id, miembro.id).catch(() => null) : null,
        moduloActivo(espacio.plan, espacio.modulos, "seo") ? articulos.borradorReciente(espacio.id).catch(() => null) : null,
      ]);
      const t = Date.parse(abierta.updated_at);
      if ((!pub || t > Date.parse(pub.created_at)) && (!art || t > Date.parse(art.updated_at))) {
        await responder(await anunciosWa.responderAnuncio(espacio, miembro.id, abierta, "descartar"));
        return true;
      }
    } else if (abierta) {
      if (input.sinDinero) { await responder("Para encender un anuncio responde ANUNCIAR desde tu WhatsApp, o entra al tablero con tu propio enlace (escribe TABLERO a tu asistente)."); return true; }
      await responder(await anunciosWa.responderAnuncio(espacio, miembro.id, abierta, "anunciar"));
      return true;
    } else if (respAnuncio === "anunciar") {
      await responder("No tengo un anuncio esperando tu respuesta (la confirmación dura 30 minutos). Revisa tu tablero → Anuncios o mándame la foto con «anúnciala».");
      return true;
    }
  }
  if (input.imagen && pideAnunciar(input.text)) {
    if (miembro.rol !== "dueno") { await responder("Solo el dueño del negocio puede preparar y encender anuncios."); return true; }
    await responder(await anunciosWa.iniciarDesdeWhatsapp(espacio, miembro.id, input.imagen.id, input.text ?? "").catch(() => "No pude preparar el anuncio ahora. Inténtalo en unos minutos o hazlo en tu tablero → Anuncios."));
    return true;
  }

  // Publicar en redes por WhatsApp (módulo «redes», dueño o encargado): foto con «publícala» o cualquier video
  // → propuesta (texto de Haiku, cuentas y hora) → SÍ / AHORA / NO / «TEXTO: …». No publica sin el SÍ.
  const publicador = puede(miembro.rol, "modulos") && moduloActivo(espacio.plan, espacio.modulos, "redes");
  if (publicador && input.text && !input.imagen && !input.video) {
    const r = respuestaPublicacion(input.text);
    const abierta = r ? await publicaciones.propuestaWhatsapp(espacio.id, miembro.id).catch(() => null) : null;
    // «PUBLICAR»/«DESCARTAR» también responden al borrador de artículo: gana lo más reciente.
    const articulo = r && abierta && r.accion !== "texto" && miembro.rol === "dueno" && moduloActivo(espacio.plan, espacio.modulos, "seo")
      ? await articulos.borradorReciente(espacio.id).catch(() => null) : null;
    const ganaArticulo = !!(articulo && abierta && Date.parse(articulo.updated_at) > Date.parse(abierta.created_at));
    if (r && abierta && !ganaArticulo) {
      await responder(await publicaciones.responderPropuestaWhatsapp(espacio, abierta, r).catch(() => "No pude hacerlo ahora. Inténtalo en unos minutos o desde tu tablero → Publicaciones."));
      return true;
    }
  }
  if (input.video || (input.imagen && pidePublicar(input.text))) {
    const sinRedes = "Publicar en tus redes viene en los planes Pro y Pro Max. Mira los planes en https://nasus.mx/asistente/planes";
    if (!moduloActivo(espacio.plan, espacio.modulos, "redes")) { await responder(sinRedes); return true; }
    if (!publicador) { await responder("Solo el dueño o el encargado pueden publicar en las redes del negocio."); return true; }
    const media = (input.video ?? input.imagen)!;
    const r = await publicaciones.iniciarDesdeWhatsapp(espacio, miembro.id, input.video ? "video" : "imagen", ideaDelPie(input.text))
      .catch(() => ({ mensaje: "No pude preparar la publicación ahora. Inténtalo en unos minutos o súbela en tu tablero → Publicaciones." }));
    if ("mensaje" in r) { await responder(r.mensaje); return true; }
    // La descarga, el archivo y el texto van en otra invocación (hasta 5 min): el webhook solo tiene 30 s.
    const ok = await dispararPropuesta(r.id, media.id);
    if (!ok) {
      await publicaciones.cancelar(espacio.id, r.id).catch(() => null);
      await responder("No pude preparar la publicación ahora. Inténtalo en unos minutos o súbela en tu tablero → Publicaciones.");
      return true;
    }
    await responder(input.video ? "🎬 Recibí tu video. Te mando la propuesta de publicación en un momento." : "📷 Recibí tu foto. Te mando la propuesta de publicación en un momento.");
    return true;
  }

  // Audios y fotos se vuelven texto y siguen el mismo camino. El tope diario se cuenta antes, para no gastar en IA de más.
  let texto = input.text;
  let eco = "";
  let contado = false;
  const hoy = fechaMX();

  // Presupuesto de IA del negocio (≤ 20 % del plan) y guarda diaria por espacio. Si la lectura falla no se
  // bloquea a nadie: el tope por persona (LLAMADAS_DIA_MAX) sigue aplicando.
  const uso = await Promise.all([esquemaStore.gastoMesMxn(espacio.id), esquemaStore.mensajesHoyEspacio(espacio.id, hoy)]).catch(() => null);
  if (uso && !permitido(espacio.plan, uso[0], uso[1], "esencial")) {
    await responder("Por hoy llegaste al límite de mensajes con el asistente de tu plan. Lo que registraste está en tu tablero; mañana seguimos. Para tener más, escribe PAGAR y sube de plan.");
    return true;
  }
  if (input.audio || input.imagen) {
    if ((await store.contarLlamadaDia(miembro, hoy)) > LLAMADAS_DIA_MAX) {
      await responder("Hoy ya usaste muchos mensajes con el asistente. Mañana seguimos; lo que registraste está en tu tablero.");
      return true;
    }
    contado = true;
    if (input.audio) {
      const dicho = await transcribirAudio(input.audio.id, input.audio.mime, espacio.id);
      if (!dicho) { await responder("No pude escuchar el audio. ¿Me lo escribes o lo mandas de nuevo?"); return true; }
      texto = dicho;
      eco = `🎤 «${dicho.length > 300 ? `${dicho.slice(0, 300)}…` : dicho}»\n\n`;
    } else if (input.imagen) {
      const leido = await leerImagen(input.imagen.id, input.imagen.mime, input.text, espacio.id);
      if (!leido) { await responder("No pude abrir la foto. Mándala de nuevo o escríbeme lo que entró o salió."); return true; }
      if (leido.trim().toUpperCase() === NADA_EN_FOTO) { await responder("No encontré nada que registrar en la foto. Escríbeme lo que entró o salió, por ejemplo: «Entraron 50 kg de azúcar»."); return true; }
      texto = input.text ? `${input.text}\nDe la foto: ${leido}` : leido;
      eco = `📷 Leí: ${leido.length > 400 ? `${leido.slice(0, 400)}…` : leido}\n\n`;
    }
  }
  if (!texto) {
    await responder("Escríbeme o mándame un audio con lo que entró o salió, por ejemplo: «Entraron 50 kg de azúcar».");
    return true;
  }
  input = { ...input, text: texto };

  if (input.audio && await membresia(input.text)) return true;
  if (esReactivar(input.text)) {
    if (miembro.rol !== "dueno") { await responder("Solo quien creó el espacio puede reactivar la prueba."); return true; }
    const hecho = await store.reactivarEspacio(espacio.id).catch(() => false);
    await responder(hecho ? "Listo, reactivé tu prueba: 5 días y 50 movimientos más. Todo lo que ya tenías sigue ahí." : "Tu prueba ya se reactivó una vez. Para seguir, escribe PAGAR: escoges tu plan y sigues donde te quedaste.");
    return true;
  }
  // Administrador del negocio: deshacer el último cambio de estructura y confirmar propuestas (solo el dueño).
  if (esDeshacerCambio(input.text)) {
    if (miembro.rol !== "dueno") { await responder("Solo quien creó el espacio puede deshacer cambios del sistema."); return true; }
    await responder((await esquemaStore.deshacerUltimoCambio(espacio.id)).mensaje);
    return true;
  }
  if (miembro.rol === "dueno") {
    const confirmacion = esConfirmacion(input.text);
    const pendiente = confirmacion ? await esquemaStore.propuestaPendiente(espacio.id, numero) : null;
    const autoPendiente = confirmacion && !pendiente ? await automatizaciones.propuestaPendiente(espacio.id, numero).catch(() => null) : null;
    if (confirmacion && autoPendiente) {
      await responder(await automatizaciones.responderPropuesta(espacio.id, autoPendiente, confirmacion === "si"));
      return true;
    }
    if (confirmacion && pendiente) {
      if (confirmacion === "no") {
        await esquemaStore.rechazarCambio(espacio.id, pendiente.id);
        await responder("Listo, no hice el cambio.");
      } else {
        await responder((await esquemaStore.aplicarCambio(espacio.id, pendiente.id)).mensaje);
      }
      return true;
    }
  }
  // Artículos (módulo «seo»): el dueño publica o descarta el borrador más reciente.
  const respArticulo = miembro.rol === "dueno" && moduloActivo(espacio.plan, espacio.modulos, "seo") ? esRespuestaArticulo(input.text) : null;
  if (respArticulo) {
    const borrador = await articulos.borradorReciente(espacio.id);
    if (!borrador) { await responder("No tengo ningún artículo pendiente de revisar. Pídeme uno con el tema, por ejemplo: «escríbeme un artículo sobre cómo elegir café»."); return true; }
    if (respArticulo === "descartar") {
      await articulos.descartarArticulo(espacio.id, borrador.id);
      await responder("Listo, lo descarté. Si quieres otro, dime el tema y qué debe decir.");
    } else {
      await responder(await articulos.publicarArticulo(espacio.id, borrador, espacio.nombre).catch(() => "No pude publicarlo ahora. Inténtalo de nuevo en unos minutos."));
    }
    return true;
  }
  if (esDeshacer(input.text)) {
    const r = await store.anularUltimo(espacio.id, numero);
    await responder(r ?? "No encontré nada reciente tuyo que anular.");
    return true;
  }
  if (esTablero(input.text) || esEntrar(input.text)) {
    // En el chat del tablero ya está dentro; con la CONTRASEÑA, un enlace personal le daría la sesión del dueño.
    if (input.web) { await responder("Ya estás dentro de tu tablero: usa el menú para ir a cada sección."); return true; }
    // Enlace de un solo uso: entra como esta persona, con su rol. Si falla, el enlace normal (pide entrar).
    const enlace = await crearEnlaceAcceso(espacio, miembro.id).catch(() => null);
    await responder(enlace
      ? `Toca para entrar a tu tablero (vale ${ACCESO_MINUTOS} min y sirve una sola vez; no lo compartas):\n${enlace}\n\nAhí tienes todo y descargas Excel y PDF. Para salir de todos tus dispositivos escribe CERRAR SESIONES.`
      : `Tu tablero: ${enlaceTablero(espacio.token)}`);
    return true;
  }
  if (esCerrarSesiones(input.text)) {
    const todos = miembro.rol === "dueno";
    await cerrarSesiones(espacio.id, todos ? undefined : miembro.id).catch(() => null);
    await responder(todos ? "Listo, cerré las sesiones del tablero de todo tu equipo. Para volver a entrar, escriban TABLERO." : "Listo, cerré tus sesiones del tablero. Para volver a entrar escribe TABLERO.");
    return true;
  }
  if (esAyuda(input.text)) {
    await responder(textoAyuda(enlaceTablero(espacio.token)));
    return true;
  }

  if (!contado && (await store.contarLlamadaDia(miembro, hoy)) > LLAMADAS_DIA_MAX) {
    await responder("Hoy ya usaste muchos mensajes con el asistente. Mañana seguimos; lo que registraste está en tu tablero.");
    return true;
  }

  let respuesta: string;
  try {
    respuesta = await correrAgente(input.text, miembro, espacio, uso, input.avisarNasus, !!input.web);
  } catch (err) {
    console.error("[asistente] agente:", err instanceof Error ? err.message : "error");
    respuesta = "No pude entender eso. ¿Me lo escribes con producto y cantidad? Por ejemplo: «Entraron 50 kg de azúcar».";
  }
  await responder(eco + respuesta);
  const turnos: Turno[] = [...store.contextoVigente(miembro), { r: "u" as const, t: input.text }, { r: "a" as const, t: respuesta }];
  await store.guardarContexto(miembro.id, recortarContexto(turnos));
  return true;
}

// ── Alta conversacional: negocio → a qué se dedica y qué registrar → prueba ─

async function atenderAlta(from: string, numero: string, text: string, enviar: Enviar, atribucion?: ResolverAtribucion, desdeAsistente?: () => Promise<boolean>, primerContacto?: () => Promise<boolean>): Promise<boolean> {
  const alta = await store.getAlta(numero);
  const responder = (t: string) => enviar(from, t);
  const giroTexto = giroDePalabraAlta(text);
  if (alta?.correo) await store.olvidarCorreoAlta(numero); // ya escribió: no hace falta el correo de «falta un paso»
  // La prueba empieza con el primer mensaje si quiere probar (el texto prellenado, aunque lo edite) o si llegó
  // desde un botón de Nasus Assistant (ID invisible del clic), escriba lo que escriba.
  // «demo …» (la palabra de siempre) o un alta ya abierta: como antes. Lo nuevo (el texto prellenado aunque lo
  // editen, o cualquier texto desde un botón del Assistant) solo en el primer contacto: nunca a un prospecto o
  // cliente de la agencia ni a un admin que ya habla con el 1602 (el miembro del asistente ya no vuelve al bot de ventas).
  // El texto exacto de nuestros botones también es claro: quien ya había escrito al 1602 no debe pedirlo dos veces.
  // Viene de contar su negocio en la página: el código lo dio el servidor, así que es tan claro como «demo …».
  const codigo = codigoEnTexto(text);
  const sim = codigo ? await simulacionSuelta(codigo).catch(() => null) : null;
  const explicita = !!sim || esTextoPrueba(text) || /\bdemo\b/i.test(text) && !!giroTexto || esPalabraAlta(text, palabraAlta());
  const nueva = !explicita && (esIntencionPrueba(text) || (!alta && !!text && !!desdeAsistente && (await desdeAsistente().catch(() => false))));
  const permitida = explicita || !!alta || (nueva && !!primerContacto && (await primerContacto().catch(() => false)));
  if ((explicita || nueva) && permitida) {
    if (sim) return empezarConSimulacion(responder, numero, alta, sim, planDeTexto(text), atribucion);
    const giro = giroTexto ?? alta?.giro ?? null;
    if (alta?.paso === 2 && alta.nombre) { // registro web: ya sabemos el negocio
      if (giro) return darBienvenida(responder, numero, alta, alta.nombre, QUE_REGISTRAR_GIRO[giro], giro);
      await responder(`¡Hola! Ya tengo tu negocio: ${alta.nombre}. ${TEXTO_PREGUNTA_REGISTRO}`);
      return true;
    }
    if (alta) await store.reiniciarPasoAlta(numero, giro); // conserva atribución y tarjeta del registro web
    else await store.iniciarAlta(numero, "whatsapp", atribucion ? await atribucion().catch(() => null) : null, { giro });
    // Sin preguntas antes: la prueba arranca ya y lo primero es usarlo. El nombre se pone después.
    const fresca = await store.getAlta(numero);
    const espacio = await store.crearEspacio({ nombre: NOMBRE_PROVISIONAL, sector: giro ? QUE_REGISTRAR_GIRO[giro] : null, queRegistrar: giro ? QUE_REGISTRAR_GIRO[giro] : null, numero, alta: fresca, giro, plan: planDeTexto(text) });
    await store.borrarAlta(numero);
    await responder(textoBienvenidaRapida(espacio.prueba_vence_at, espacio.limite_movimientos, enlaceTablero(espacio.token), giro));
    return true;
  }
  if (!alta || !text) return false;
  if (!respuestaAltaValida(text)) { // un saludo o «xxx» no es el negocio ni lo que quiere registrar: se vuelve a preguntar
    await responder(TEXTO_ALTA_NO_ENTENDI + (alta.paso === 1 ? textoPreguntaNegocio(alta.giro) : TEXTO_PREGUNTA_REGISTRO));
    return true;
  }
  if (alta.paso === 1) {
    const nombre = text.trim().slice(0, 120);
    // Con el giro elegido en la web ya sabemos qué quiere registrar: no se le vuelve a preguntar.
    if (alta.giro) return darBienvenida(responder, numero, alta, nombre, QUE_REGISTRAR_GIRO[alta.giro], alta.giro);
    await store.avanzarAlta(numero, nombre, "");
    await responder(TEXTO_PREGUNTA_REGISTRO);
    return true;
  }
  const detalle = text.trim().slice(0, 500);
  return darBienvenida(responder, numero, alta, alta.nombre || "Mi negocio", detalle, alta.giro);
}

/**
 * Contó su negocio en la página: la prueba empieza ya acomodada a él (perfil, campos, su producto con precio y la
 * simulación en el tablero) y en el plan que escogió. Si algo de eso falla, la prueba empieza igual.
 */
async function empezarConSimulacion(responder: (t: string) => Promise<unknown>, numero: string, alta: store.Alta | null, sim: Simulacion, planTexto: PlanId, atribucion?: ResolverAtribucion): Promise<true> {
  if (!alta) await store.iniciarAlta(numero, "whatsapp", atribucion ? await atribucion().catch(() => null) : null);
  const fresca = await store.getAlta(numero);
  const perfil = leerPerfil(sim.resultado.perfil), nombre = fresca?.nombre || NOMBRE_PROVISIONAL;
  const giro = perfil ? giroDe(perfil) : sim.resultado.esCita ? "citas" as const : "pedidos" as const;
  const espacio = await store.crearEspacio({ nombre, sector: perfil?.negocio ?? `${sim.resultado.nombre} (${sim.resultado.categoria})`, queRegistrar: QUE_REGISTRAR_GIRO[giro], numero, alta: fresca, giro, plan: planTexto });
  await store.borrarAlta(numero);
  const precio = sim.entrada.a.precio;
  const [producto, hechos] = await Promise.all([
    traerSimulacion(espacio.id, sim),
    perfil ? aplicarPerfil(espacio.id, numero, perfil, espacio.plan) : Promise.resolve([]),
  ]);
  const enlace = enlaceTablero(espacio.token);
  await responder(perfil
    ? textoBienvenidaPerfil(perfil, { producto: producto ? sim.resultado.nombre : null, precio, hechos, plan: espacio.plan, venceISO: espacio.prueba_vence_at, limite: espacio.limite_movimientos, enlace })
    : textoBienvenidaRapida(espacio.prueba_vence_at, espacio.limite_movimientos, enlace, giro));
  // Pro y Pro Max los configura el equipo con la persona. Quien se registró con plan en la web ya se avisó allá.
  if (espacio.plan !== "basica" && !fresca?.plan) {
    const plan = espacio.plan === "pro" ? "Pro" : "Pro Max";
    const lead = await sincronizarLead({ numero, ciclo: "prueba", origen: "assistant_whatsapp", espacioId: espacio.id, plan: espacio.plan, interes: espacio.plan });
    if (lead) await avisarAdmin(`Empezó su prueba de Nasus Assistant ${plan}: ${perfil?.negocio ?? "sin perfil"} (+${numero}). Contáctalo para configurarlo.`, { motivo: `Assistant ${plan}`, contacto: `${perfil?.negocio ?? "Sin nombre"} +${numero}`, enlace: `${sitio()}/admin/leads/${lead}` }).catch(() => {});
  }
  return true;
}

/** Liga la simulación al negocio nuevo y crea el producto con su precio. false si algo falló: la prueba empieza igual. */
async function traerSimulacion(espacioId: string, sim: Simulacion): Promise<boolean> {
  try {
    if (!(await ligarSimulacion(sim.codigo, espacioId))) return false;
    const producto = await store.productoPorNombre(espacioId, sim.resultado.nombre, sim.resultado.esCita ? "servicio" : "pieza");
    if (sim.entrada.a.precio !== null) await store.guardarDatosBaseProducto(espacioId, producto.id, { precio: sim.entrada.a.precio });
    return true;
  } catch { console.error("[asistente] traer_simulacion"); return false; }
}

async function darBienvenida(responder: (t: string) => Promise<unknown>, numero: string, alta: store.Alta, nombre: string, queRegistrar: string, giro: Giro | null): Promise<true> {
  const espacio = await store.crearEspacio({ nombre, sector: queRegistrar.slice(0, 200), queRegistrar, numero, alta, giro });
  await store.borrarAlta(numero);
  await responder(textoBienvenida(espacio.nombre, espacio.prueba_vence_at, espacio.limite_movimientos, enlaceTablero(espacio.token), giro));
  return true;
}

// ── Agente ──────────────────────────────────────────────────────────────────

type Uso = [gastoMxn: number, mensajesHoy: number] | null;

/** Qué herramientas de datos propios tiene sentido ofrecer según lo que ya creó el negocio. */
const datosDe = (e: EsquemaNegocio) => ({ tablas: e.objetos.some((o) => !o.archivado), camposProducto: camposActivos(e.campos, "productos").length > 0, fechaProducto: !!campoFecha(e) });

async function correrAgente(text: string, miembro: Miembro, espacio: Espacio, uso: Uso, avisarNasus?: AvisarNasus, web = false): Promise<string> {
  const esDueno = miembro.rol === "dueno";
  const [productos, esquema] = await Promise.all([
    store.listarProductos(espacio.id),
    esquemaStore.cargarEsquema(espacio.id).catch((): EsquemaNegocio => ({ objetos: [], campos: [] })),
  ]);
  const propios = promptCamposPropios(esquema), perfil = leerPerfil(espacio.perfil);
  const activos = modulosActivos(espacio.plan, espacio.modulos);
  const lista = productos.length ? productos.slice(0, 120).map((p) => `${p.nombre} (${p.unidad})`).join(", ") : "ninguno todavía";
  const previos = store.contextoVigente(miembro);
  while (previos.length && previos[0].r !== "u") previos.shift();
  const respuesta = await callLLM({
    model: CLAUDE_HAIKU_MODEL,
    max_tokens: 800,
    system: [
      { type: "text", text: PROMPT_AGENTE, cache_control: { type: "ephemeral" } },
      ...(esDueno ? [{ type: "text" as const, text: PROMPT_ADMIN }] : []),
      ...(activos.includes("directorio") ? [{ type: "text" as const, text: PROMPT_DIRECTORIO }] : []),
      ...(activos.includes("inventario_avanzado") ? [{ type: "text" as const, text: PROMPT_INVENTARIO_AVANZADO }] : []),
      ...(activos.includes("anuncios") ? [{ type: "text" as const, text: PROMPT_ANUNCIOS }] : []),
      ...(activos.includes("leads") ? [{ type: "text" as const, text: PROMPT_LEADS }] : []),
      ...(miembro.rol !== "equipo" && activos.includes("opinion") ? [{ type: "text" as const, text: PROMPT_OPINION }] : []),
      ...(activos.includes("caja") ? [{ type: "text" as const, text: PROMPT_PEDIDOS }] : []),
      ...(esDueno && activos.includes("seo") ? [{ type: "text" as const, text: PROMPT_ARTICULOS }] : []),
      ...(esDueno && activos.includes("automatizaciones") ? [{ type: "text" as const, text: PROMPT_AUTOMATIZACIONES }] : []),
      { type: "text", text: `Negocio: ${espacio.nombre}. Ahora es ${ahoraMXTexto()}. Productos existentes: ${lista}.` },
      ...(perfil ? [{ type: "text" as const, text: promptPerfil(perfil) }] : []),
      ...(propios ? [{ type: "text" as const, text: propios }] : []),
    ],
    messages: [
      ...previos.map((t) => ({ role: (t.r === "u" ? "user" : "assistant") as "user" | "assistant", content: t.t })),
      { role: "user", content: text.slice(0, 1500) },
    ],
    tools: herramientasPara(activos, esDueno, { ...datosDe(esquema), opinion: miembro.rol !== "equipo" }),
    tool_choice: { type: "required" },
    feature: "asistente_inventario",
    cliente: espacio.id,
  }, createGroqCallBudget());

  const usos = respuesta.content.filter((b): b is LLMToolUseBlock => b.type === "tool_use");
  if (!usos.length) {
    const libre = respuesta.content.filter((b): b is Extract<LLMContentBlock, { type: "text" }> => b.type === "text").map((b) => b.text).join("\n").trim();
    return libre.slice(0, 600) || "¿Me lo escribes con producto y cantidad?";
  }
  const partes: string[] = [];
  for (const u of usos.slice(0, 4)) partes.push(await ejecutar(u, miembro, espacio, uso, esquema, avisarNasus, web));
  return partes.filter(Boolean).join("\n\n");
}

async function crearRecordatorioDesdeHerramienta(entrada: Record<string, unknown>, miembro: Miembro, espacio: Espacio): Promise<string> {
  const texto = typeof entrada.texto === "string" ? entrada.texto.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  if (!texto) return "¿Qué quieres que te recuerde?";
  const cuando = parseFechaRecordatorio(entrada.cuando);
  if (!cuando) return "No pude entender cuándo. Dímelo con día y hora, por ejemplo: «mañana a las 10» o «el viernes a las 9».";
  const pendientes = await store.listarRecordatorios(espacio.id);
  if (pendientes.length >= MAX_RECORDATORIOS_PENDIENTES) return `Ya tienes ${MAX_RECORDATORIOS_PENDIENTES} recordatorios pendientes. Cancela alguno para agregar otro («¿Qué recordatorios tengo?»).`;
  await store.crearRecordatorio(espacio.id, miembro.numero, texto, cuando);
  return `⏰ Listo, te lo recuerdo el ${formatearFechaMX(cuando)}:\n${texto}`;
}

async function ejecutar(llamada: LLMToolUseBlock, miembro: Miembro, espacio: Espacio, uso: Uso, esquema: EsquemaNegocio, avisarNasus?: AvisarNasus, web = false): Promise<string> {
  const entrada = llamada.input ?? {};
  // Defensa: aunque la IA no recibe herramientas de módulos apagados ni de administración si no es el dueño,
  // aquí se vuelve a comprobar.
  const activos = modulosActivos(espacio.plan, espacio.modulos);
  const esDueno = miembro.rol === "dueno";
  if (!herramientasPara(activos, esDueno, { ...datosDe(esquema), opinion: miembro.rol !== "equipo" }).some((t) => t.name === llamada.name)) return "";
  switch (llamada.name) {
    case "membresia":
      // La IA nunca cancela: eso lo escribe la persona.
      return entrada.accion === "cancelar" ? "Para cancelar tu membresía escribe CANCELAR MEMBRESÍA. Lo que ya pagaste se respeta y tus datos se conservan." : responderPagar(espacio, miembro.id, web);
    case "hablar_con_nasus": {
      const tipo = entrada.tipo === "cotizar" ? "cotizar" as const : "persona" as const;
      const resumen = typeof entrada.resumen === "string" ? entrada.resumen.replace(/\s+/g, " ").trim().slice(0, 300) : "";
      if (avisarNasus) await avisarNasus(tipo, resumen);
      else await avisarAdmin(`${tipo === "cotizar" ? "💰 Quiere cotizar" : "🙋 Pide hablar con una persona"} (chat del tablero de Nasus Assistant): ${espacio.nombre.slice(0, 80)} +${miembro.numero}\n${resumen}`, {
        motivo: tipo === "cotizar" ? "Quiere cotizar o avanzar" : "Pidió hablar con un asesor", contacto: `${espacio.nombre.slice(0, 60)} +${miembro.numero}`, enlace: `${sitio()}/admin/whatsapp`,
      });
      return tipo === "cotizar" ? "Listo, ya le avisé al equipo de Nasus. Una persona te escribe por aquí para verlo contigo." : "Listo, ya avisé para que una persona del equipo de Nasus te escriba por aquí.";
    }
    case "registrar_en_tabla": {
      const obj = buscarObjeto(esquema, entrada.tabla);
      if (!obj) return "No encontré esa tabla. Escribe «¿qué tablas tengo?» para verlas.";
      const datos = limpiarExtra(esquema.campos, `o:${obj.clave}`, entrada.datos);
      if (!Object.keys(datos).length) return `¿Qué datos guardo en ${obj.nombre}? Campos: ${camposActivos(esquema.campos, `o:${obj.clave}`).map((c) => c.nombre).join(", ")}.`;
      const objetoId = await store.objetoIdPorClave(espacio.id, obj.clave);
      if (!objetoId) return "No encontré esa tabla.";
      const { bloqueado, estado } = await permitirEscritura(espacio, true);
      if (bloqueado) return textoBloqueo(estado.motivo ?? "vencida", espacio.limite_movimientos, enlacePagoManual(), !!espacio.activado_at);
      await store.insertarRegistro(espacio.id, objetoId, datos, miembro.numero);
      return `📋 Guardé en ${obj.nombre}:\n${resumenExtra(esquema.campos, `o:${obj.clave}`, datos)}`;
    }
    case "consultar_tabla": {
      const obj = buscarObjeto(esquema, entrada.tabla);
      if (!obj) return "No encontré esa tabla. Escribe «¿qué tablas tengo?» para verlas.";
      const objetoId = await store.objetoIdPorClave(espacio.id, obj.clave);
      if (!objetoId) return "No encontré esa tabla.";
      const q = typeof entrada.buscar === "string" ? normalizar(entrada.buscar) : "";
      const todos = await store.listarRegistros(espacio.id, objetoId);
      const filas = q ? todos.filter((r) => normalizar(Object.values(r.datos).map(String).join(" ")).includes(q)) : todos;
      if (!filas.length) return q ? `No encontré «${entrada.buscar}» en ${obj.nombre}.` : `${obj.nombre} todavía no tiene registros.`;
      const lineas = filas.slice(0, 10).map((r, i) => `${i + 1}. ${resumenExtra(esquema.campos, `o:${obj.clave}`, r.datos)}`);
      return `📋 ${obj.nombre}${q ? ` (${filas.length} con «${entrada.buscar}»)` : ` · últimos ${Math.min(filas.length, 10)} de ${filas.length}`}:\n${lineas.join("\n")}`;
    }
    case "datos_producto": {
      const nombre = typeof entrada.producto === "string" ? normalizar(entrada.producto) : "";
      const producto = nombre ? (await store.listarProductos(espacio.id)).find((p) => normalizar(p.nombre) === nombre) : undefined;
      if (!producto) return "No tengo ese producto registrado todavía. Primero dime cuánto tienes, por ejemplo: «Tengo 20 cajas de aceite».";
      const datos = limpiarExtra(esquema.campos, "productos", entrada.datos);
      if (!Object.keys(datos).length) return `¿Qué dato guardo de ${producto.nombre}?`;
      await store.guardarExtraProducto(espacio.id, producto, datos);
      return `🏷️ ${producto.nombre}: ${resumenExtra(esquema.campos, "productos", datos)}`;
    }
    case "conocer_negocio": {
      const dicho = limpiarEntrada({ producto: typeof entrada.descripcion === "string" ? entrada.descripcion.slice(0, 160) : "", detalle: entrada.descripcion });
      if (!dicho) return "¿De qué es tu negocio? Por ejemplo: «tengo una frutería a domicilio».";
      if (uso && !permitido(espacio.plan, uso[0], uso[1], "accesorio")) return "Ya anoté de qué es tu negocio. Escríbeme lo que entra, lo que vendes o quién te debe.";
      const perfil = await perfilar(dicho, "asistente_perfil", { espacioId: espacio.id });
      if (!perfil) return "Cuéntame un poco más: qué vendes o qué servicio das.";
      // La estructura se agrega sola solo la primera vez, cuando todavía no hay nada propio que mover.
      const nuevo = !leerPerfil(espacio.perfil) && !esquema.campos.length && !esquema.objetos.length;
      const hechos = await aplicarPerfil(espacio.id, miembro.numero, nuevo ? perfil : { ...perfil, campos: [], tabla: null }, espacio.plan);
      return `Listo, me acomodé a tu negocio: *${perfil.negocio}*.${hechos.length ? `\n${hechos.map((h) => `• Te agregué ${h}`).join("\n")}\nSi no lo quieres, escribe DESHACER CAMBIO.` : ""}\n\nPrueba con:\n${perfil.frases.map((f) => `• «${f}»`).join("\n")}`;
    }
    case "personalizar": {
      const pedido = typeof entrada.pedido === "string" ? entrada.pedido.trim() : "";
      if (!pedido) return "¿Qué quieres cambiar? Por ejemplo: «agrega código de cliente a mis ventas».";
      if (uso && !permitido(espacio.plan, uso[0], uso[1], "accesorio")) return `Este mes tu negocio ya está cerca del uso de IA incluido en tu plan (${presupuestoMxn(espacio.plan)} MXN). Los cambios al sistema se reanudan el próximo mes, o escríbenos si lo necesitas ya.`;
      const tope = limitePersonalizarSemana(espacio.plan);
      if (tope != null) {
        if (/\btablas?\b/i.test(pedido) && !/\bcampo|columna/i.test(pedido)) return TEXTO_TABLAS_PRO;
        const usadas = await esquemaStore.personalizacionesSemana(espacio.id).catch(() => 0);
        if (usadas >= tope) return textoTopeSemana(tope);
      }
      const esquema = await esquemaStore.cargarEsquema(espacio.id);
      const diseno = await esquemaStore.disenarCambio(espacio.id, esquema, pedido);
      if (!diseno) return "No logré entender el cambio. ¿Me lo dices de otra forma? Por ejemplo: «agrega un campo de código de cliente a mis ventas».";
      if ("noCabe" in diseno) return `Eso no lo puedo hacer yo solo: ${diseno.noCabe}\n¿Quieres que se lo pase al equipo de Nasus para que lo revisen y te coticen? Responde «sí, pásalo».`;
      if (!cambioPermitidoEnPlan(espacio.plan, diseno.cambio.tipo)) return TEXTO_TABLAS_PRO;
      const r = await esquemaStore.proponerCambio(espacio.id, miembro.numero, diseno.cambio);
      return r.ok ? textoConfirmar(r.resumen) : r.mensaje;
    }
    case "ver_personalizacion": return textoPersonalizacion(activos, await esquemaStore.cargarEsquema(espacio.id));
    case "cambiar_modulo": {
      const id = entrada.modulo;
      if (!esModuloId(id) || typeof entrada.encendido !== "boolean") return "¿Qué quieres encender o apagar?";
      const info = MODULOS.find((m) => m.id === id)!;
      if (!incluido(espacio.plan, id)) return `«${info.nombre}» no viene en tu plan. Escribe PAGAR para subir de plan.`;
      await esquemaStore.guardarModulo(espacio.id, espacio.plan, espacio.modulos, id, entrada.encendido);
      return entrada.encendido ? `Listo, encendí «${info.nombre}».` : `Listo, apagué «${info.nombre}». No se borra nada; vuelve a encenderlo cuando quieras.`;
    }
    case "solicitar_desarrollo": {
      const descripcion = typeof entrada.descripcion === "string" ? entrada.descripcion.trim() : "";
      if (descripcion.length < 10) return "Cuéntame con un poco más de detalle qué necesitas y se lo paso al equipo.";
      const tipo = entrada.tipo === "ajuste" || entrada.tipo === "problema" ? entrada.tipo : "nuevo_feature";
      await esquemaStore.solicitarDesarrollo({ numero: miembro.numero, negocio: espacio.nombre, descripcion, tipo });
      return "Listo, se lo pasé al equipo de Nasus. Te escriben por aquí para revisarlo y, si lleva desarrollo, te mandan la cotización.";
    }
    case "registrar_movimientos": return registrarMovimientos(entrada.movimientos, miembro, espacio, esquema);
    case "registrar_pago": return registrarPago(entrada, miembro, espacio);
    case "apartar_pedido": case "consultar_pedidos": case "cambiar_pedido": return herramientaPedidos(llamada.name, entrada, miembro, espacio);
    case "consultar_stock": {
      const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
      const filtro = typeof entrada.producto === "string" ? entrada.producto.trim() : "";
      let filas = calcularStock(productos, movs);
      if (entrada.faltantes === true && !filtro) return formatearFaltantes(filas);
      if (filtro) {
        const q = normalizar(filtro);
        filas = filas.filter((f) => normalizar(f.producto.nombre).includes(q) || q.includes(normalizar(f.producto.nombre)));
        if (!filas.length) return `No tengo registrado «${filtro}». Dime cuánto tienes, por ejemplo: «Tengo 20 kg de ${filtro}».`;
      }
      return formatearStock(filas, filtro || undefined);
    }
    case "consultar_fechas": {
      const campo = campoFecha(esquema);
      if (!campo) return "";
      const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
      return formatearPorFecha(calcularStock(productos, movs), campo, fechaMX());
    }
    case "consultar_deudas": {
      const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
      const filtro = typeof entrada.contraparte === "string" ? entrada.contraparte.trim() : "";
      let saldos = calcularSaldos(movs, pagos);
      if (filtro) saldos = saldos.filter((s) => normalizar(s.contraparte).includes(normalizar(filtro)) || normalizar(filtro).includes(normalizar(s.contraparte)));
      return formatearDeudas(saldos, filtro || undefined);
    }
    case "resumen": {
      const periodo = entrada.periodo === "ayer" || entrada.periodo === "semana" ? entrada.periodo : "hoy";
      const { desde, hasta } = rangoPeriodo(periodo);
      const [productos, todos, delPeriodo, pagosPeriodo, pagosTodos] = await Promise.all([
        store.listarProductos(espacio.id), store.listarMovimientos(espacio.id),
        store.listarMovimientos(espacio.id, { desde, hasta }), store.listarPagos(espacio.id, { desde, hasta }), store.listarPagos(espacio.id),
      ]);
      return formatearResumen(periodo === "semana" ? "de los últimos 7 días" : periodo === "ayer" ? "de ayer" : "de hoy", delPeriodo, pagosPeriodo, productos, calcularSaldos(todos, pagosTodos), calcularStock(productos, todos));
    }
    case "agregar_miembro": {
      if (miembro.rol !== "dueno") return "Solo el dueño puede agregar personas.";
      const nuevo = canonicoNumero(String(entrada.numero ?? ""));
      if (!nuevo) return "Ese número no parece un celular. Escríbelo con 10 dígitos.";
      const tope = MIEMBROS_POR_PLAN[espacio.plan] ?? MIEMBROS_POR_PLAN.basica;
      if ((await store.contarMiembros(espacio.id)) >= tope) {
        return espacio.plan === "basica"
          ? `Tu plan incluye ${tope} personas: tú y una más. Con el plan Pro pueden usarlo hasta ${MIEMBROS_POR_PLAN.pro}.`
          : espacio.plan === "pro" ? `Tu plan incluye hasta ${tope} personas. Con Pro Max pueden usarlo hasta ${MIEMBROS_POR_PLAN.promax}.` : `Tu plan incluye hasta ${tope} personas.`;
      }
      const nombre = typeof entrada.nombre === "string" ? entrada.nombre.trim() : null;
      const r = await store.agregarMiembro(espacio.id, nuevo, nombre || null);
      return r === "existe" ? "Ese número ya está registrado en un negocio." : `Listo${nombre ? `, agregué a ${nombre}` : ""}. Que me escriba por este mismo WhatsApp y ya queda dentro.`;
    }
    case "consultar_contacto": return consultarContacto(entrada, espacio);
    case "datos_base_producto": return datosBaseProducto(entrada, espacio);
    case "consultar_reorden": {
      const [contactos, movs, pagos, productos] = await Promise.all([store.listarContactos(espacio.id).catch(() => []), store.listarMovimientos(espacio.id), store.listarPagos(espacio.id), store.listarProductos(espacio.id)]);
      return formatearReorden(analizarInventario(productos, movs, calcularFichas(contactos, movs, pagos, productos)));
    }
    case "consultar_margen": {
      const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
      const filtro = typeof entrada.producto === "string" ? entrada.producto.trim().slice(0, 80) : "";
      let filas = calcularMargenes(productos, movs);
      if (filtro) {
        const q = normalizar(filtro);
        filas = filas.filter((f) => { const n = normalizar(f.producto.nombre); return n.includes(q) || q.includes(n); });
        if (!filas.length) return `No tengo registrado «${filtro}».`;
      }
      return formatearMargenes(filas, filtro || undefined);
    }
    case "guardar_contacto": return guardarContacto(entrada, espacio);
    case "consultar_leads": {
      if (!moduloActivo(espacio.plan, espacio.modulos, "leads")) return "Leads de tu web no está encendido.";
      const leads = await listarLeads(espacio.id, 200);
      return formatearLeads(entrada.solo_nuevos === true ? leads.filter((l) => l.estado === "nuevo") : leads, enlaceTablero(espacio.token));
    }
    case "consultar_opinion": {
      const dias = entrada.dias === 7 || entrada.dias === 90 ? entrada.dias : 30;
      return formatearOpinion(armarTablero(await listarOpiniones(espacio.id, dias * 2), dias), `${enlaceTablero(espacio.token)}/opinion`);
    }
    case "consultar_anuncios": {
      const dias = entrada.dias === 7 ? 7 : DIAS_ANUNCIOS;
      const cuentas = await cuentasAnuncios(espacio.id);
      const filas = await listarMetricas(espacio.id, desdeHace(dias));
      return formatearAnuncios(resumirAnuncios(filas, desdeHace(dias)), dias, cuentas);
    }
    case "automatizar": {
      const pedido = typeof entrada.pedido === "string" ? entrada.pedido.trim() : "";
      if (!pedido) return "¿Qué quieres que haga solo? Por ejemplo: «cada lunes a las 9 mándame qué tengo que pedir».";
      if (uso && !permitido(espacio.plan, uso[0], uso[1], "accesorio")) return `Este mes tu negocio ya está cerca del uso de IA incluido en tu plan (${presupuestoMxn(espacio.plan)} MXN). Las automatizaciones nuevas se reanudan el próximo mes; las que ya tienes siguen funcionando.`;
      const productos = (await store.listarProductos(espacio.id)).map((p) => p.nombre);
      const diseno = await automatizaciones.disenar(espacio.id, pedido, { productos, activos });
      if (!diseno) return "No logré entender la automatización. ¿Me la dices como «cuando pase esto, haz aquello»?";
      if ("noCabe" in diseno) return `Eso todavía no lo puedo automatizar yo solo: ${diseno.noCabe}
¿Quieres que se lo pase al equipo de Nasus para que lo revisen y te coticen? Responde «sí, pásalo».`;
      const r = await automatizaciones.proponer(espacio.id, miembro.numero, diseno, activos);
      return r.ok ? textoConfirmarAutomatizacion(diseno) : r.mensaje;
    }
    case "consultar_automatizaciones": return formatearLista(await automatizaciones.listar(espacio.id));
    case "cambiar_automatizacion": {
      const accion = entrada.accion === "pausar" || entrada.accion === "reanudar" || entrada.accion === "borrar" ? entrada.accion : null;
      const cual = typeof entrada.cual === "string" ? entrada.cual.trim().slice(0, 80) : "";
      if (!accion || !cual) return "¿Cuál automatización y qué hago con ella: pausar, reanudar o borrar?";
      return automatizaciones.cambiar(espacio.id, cual, accion);
    }
    case "pedir_articulo": {
      const pedido = limpiarPedido(entrada.tema, entrada.detalles);
      if (!pedido) return "¿Sobre qué tema quieres el artículo?";
      return articulos.pedirArticulo(espacio.id, miembro.numero, pedido);
    }
    case "recordar": return crearRecordatorioDesdeHerramienta(entrada, miembro, espacio);
    case "consultar_recordatorios": {
      const lista = await store.listarRecordatorios(espacio.id);
      return lista.length ? `⏰ Recordatorios pendientes:\n${lista.map((r, i) => `${i + 1}. ${formatearFechaMX(new Date(r.vence_at))} — ${r.texto}`).join("\n")}` : "No tienes recordatorios pendientes. Dime, por ejemplo: «Recuérdame cobrarle a Don Juan el viernes».";
    }
    case "cancelar_recordatorio": {
      const lista = await store.listarRecordatorios(espacio.id);
      const pos = typeof entrada.posicion === "number" ? Math.round(entrada.posicion) : 0;
      const q = typeof entrada.texto === "string" ? normalizar(entrada.texto) : "";
      const objetivo = pos >= 1 && pos <= lista.length ? lista[pos - 1] : q ? lista.find((r) => normalizar(r.texto).includes(q)) : undefined;
      if (!objetivo) return lista.length ? "No encontré ese recordatorio. Escribe «¿Qué recordatorios tengo?» y dime el número a cancelar." : "No tienes recordatorios pendientes.";
      await store.cancelarRecordatorio(objetivo.id);
      return `Listo, cancelé: ${objetivo.texto}`;
    }
    case "deshacer_ultimo": return (await store.anularUltimo(espacio.id, miembro.numero)) ?? "No encontré nada reciente tuyo que anular.";
    case "responder": return typeof entrada.texto === "string" ? entrada.texto.slice(0, 600) : "";
    default: return "";
  }
}

async function datosBaseProducto(entrada: Record<string, unknown>, espacio: Espacio): Promise<string> {
  const nombre = typeof entrada.producto === "string" ? entrada.producto.trim() : "";
  if (!nombre) return "¿De qué producto?";
  const q = normalizar(nombre);
  const productos = await store.listarProductos(espacio.id);
  const producto = productos.find((p) => normalizar(p.nombre) === q) ?? productos.find((p) => normalizar(p.nombre).includes(q) || q.includes(normalizar(p.nombre)));
  if (!producto) return `No tengo registrado «${nombre}». Primero dime cuánto tienes, por ejemplo: «Tengo 20 kg de ${nombre}».`;
  const datos = limpiarDatosBase(entrada);
  if (!Object.keys(datos).length) return `¿Qué guardo de ${producto.nombre}? Puede ser su costo, su precio de venta, su SKU o su mínimo.`;
  await store.guardarDatosBaseProducto(espacio.id, producto.id, datos);
  const costo = datos.costo ?? producto.costo, precio = datos.precio ?? producto.precio;
  const partes = [
    datos.costo !== undefined && `costo ${fmtMonto(datos.costo)} por ${producto.unidad}`,
    datos.precio !== undefined && `precio ${fmtMonto(datos.precio)} por ${producto.unidad}`,
    datos.sku && `SKU ${datos.sku}`,
    datos.stock_minimo !== undefined && `mínimo ${fmtCantidad(datos.stock_minimo)} ${producto.unidad}`,
  ].filter(Boolean);
  const margen = costo != null && precio ? `\nMargen: ${fmtPorcentaje((precio - costo) / precio)}${precio < costo ? " ⚠️ lo vendes por debajo de su costo" : ""}` : "";
  return `🏷️ ${producto.nombre}: ${partes.join(", ")}.${margen}`;
}

async function fichasDe(espacioId: string) {
  const [contactos, movs, pagos, productos] = await Promise.all([store.listarContactos(espacioId), store.listarMovimientos(espacioId), store.listarPagos(espacioId), store.listarProductos(espacioId)]);
  return calcularFichas(contactos, movs, pagos, productos);
}

async function consultarContacto(entrada: Record<string, unknown>, espacio: Espacio): Promise<string> {
  const fichas = await fichasDe(espacio.id);
  const tipo = entrada.tipo === "cliente" || entrada.tipo === "proveedor" ? entrada.tipo : undefined;
  const producto = typeof entrada.producto === "string" ? entrada.producto.trim().slice(0, 80) : "";
  if (producto) {
    const t = tipo ?? "proveedor";
    const r = fichasPorProducto(fichas, producto, t);
    if (!r.length) return t === "proveedor" ? `No tengo registrado de quién te llega «${producto}». Cuando registres la entrada dime de quién, por ejemplo: «Llegaron 10 kg de ${producto} de Abarrotes Lupe».` : `Nadie tiene registradas compras de «${producto}».`;
    return `${t === "proveedor" ? `🚚 Te surten ${producto}` : `🛒 Te compran ${producto}`}:\n${r.slice(0, 8).map(({ ficha, linea }, i) => `${i + 1}. ${ficha.nombre} · ${fmtCantidad(linea.cantidad)} ${linea.unidad} en ${linea.veces} ${linea.veces === 1 ? "vez" : "veces"}`).join("\n")}`;
  }
  const nombre = limpiarNombre(entrada.nombre);
  if (!nombre) return formatearDirectorio(fichas, tipo);
  const r = buscarFichas(fichas, nombre);
  if (!r.length) return `No tengo a «${nombre}» en tu directorio. Se agrega solo cuando registras algo con su nombre, o dime su teléfono para guardarlo.`;
  if (r.length > 1) return `Encontré a varios: ${r.slice(0, 6).map((f) => f.nombre).join(", ")}. ¿Cuál?`;
  return formatearFicha(r[0]);
}

async function guardarContacto(entrada: Record<string, unknown>, espacio: Espacio): Promise<string> {
  const nombre = limpiarNombre(entrada.nombre);
  if (!nombre) return "¿De quién es el dato?";
  const datos: { tipo?: "cliente" | "proveedor" | "ambos"; telefono?: string; nota?: string } = {};
  if (typeof entrada.telefono === "string" && entrada.telefono.trim()) {
    const tel = canonicoNumero(entrada.telefono);
    if (!tel) return "Ese teléfono no parece un número válido. Escríbelo con 10 dígitos.";
    datos.telefono = tel;
  }
  if (esTipoContacto(entrada.tipo)) datos.tipo = entrada.tipo;
  const nota = limpiarNota(entrada.nota);
  if (nota) datos.nota = nota;
  if (!Object.keys(datos).length) return `¿Qué guardo de ${nombre}? Puede ser su teléfono, si es cliente o proveedor, o una nota.`;
  const fichas = await fichasDe(espacio.id);
  const existente = buscarFichas(fichas, nombre).find((f) => f.clave === normalizar(nombre));
  if (!existente && (await store.listarContactos(espacio.id)).length >= MAX_CONTACTOS) return `Ya tienes ${MAX_CONTACTOS} contactos guardados. Escríbenos para ampliarlo.`;
  await store.guardarContacto(espacio.id, existente?.nombre ?? nombre, datos);
  const hecho = [datos.telefono && "teléfono", datos.tipo && etiquetaTipo(datos.tipo).toLowerCase(), datos.nota && "nota"].filter(Boolean).join(", ");
  return `📇 Guardé ${hecho} de ${existente?.nombre ?? nombre}.`;
}

async function permitirEscritura(espacio: Espacio, soloVigencia = false) {
  const usados = await store.contarMovimientos(espacio.id);
  const estado = evaluarPrueba(espacio, usados);
  const bloqueado = soloVigencia ? estado.motivo === "vencida" : !estado.permitido;
  if (bloqueado && estado.motivo === "vencida") await store.marcarVencido(espacio.id);
  return { usados, estado, bloqueado };
}

async function registrarMovimientos(raw: unknown, miembro: Miembro, espacio: Espacio, esquema: EsquemaNegocio): Promise<string> {
  const items = sanitizarMovimientos(raw);
  if (!items.length) return "No alcancé a entender qué registrar. ¿Me dices producto y cantidad? Por ejemplo: «Entraron 50 kg de azúcar».";
  const { usados, estado, bloqueado } = await permitirEscritura(espacio);
  if (bloqueado) return textoBloqueo(estado.motivo ?? "limite", espacio.limite_movimientos, enlacePagoManual(), !!espacio.activado_at);

  const cupo = Number.isFinite(estado.restantes) ? estado.restantes : items.length;
  const candidatos = items.slice(0, cupo);
  // Política de catálogo: hasta PRODUCTOS_POR_PLAN productos distintos por negocio; uno nuevo que no cabe se rechaza.
  const MAX_PRODUCTOS = PRODUCTOS_POR_PLAN[espacio.plan] ?? PRODUCTOS_POR_PLAN.basica;
  const conocidos = new Set((await store.listarProductos(espacio.id)).map((p) => normalizar(p.nombre)));
  const aplicar: typeof candidatos = [];
  const nuevos = new Set<string>();
  const rechazados: string[] = [];
  for (const item of candidatos) {
    const norm = normalizar(item.producto);
    if (!conocidos.has(norm)) {
      if (conocidos.size >= MAX_PRODUCTOS) { rechazados.push(item.producto); continue; }
      conocidos.add(norm);
      nuevos.add(norm);
    }
    aplicar.push(item);
  }
  if (!aplicar.length) return `No pude registrarlo: tu plan permite hasta ${MAX_PRODUCTOS} productos distintos y ya llegaste. Escribe TABLERO para revisarlos.`;
  const ids: string[] = [];
  const etiquetas: string[] = [];
  for (const item of aplicar) {
    const producto = await store.productoPorNombre(espacio.id, item.producto, item.unidad);
    const extra = limpiarExtra(esquema.campos, "movimientos", item.extra);
    await store.insertarMovimiento(espacio.id, producto.id, item, miembro.numero, extra);
    ids.push(producto.id);
    const r = resumenExtra(esquema.campos, "movimientos", extra);
    if (r) etiquetas.push(`🏷️ ${producto.nombre}: ${r}`);
  }
  const [productos, movs] = await Promise.all([store.listarProductos(espacio.id), store.listarMovimientos(espacio.id)]);
  const filas = new Map(calcularStock(productos, movs).map((f) => [f.producto.id, f]));
  const lineas: LineaRegistro[] = aplicar.map((item, i) => {
    const fila = filas.get(ids[i]);
    return {
      tipo: item.tipo, cantidad: item.cantidad, unidad: fila?.producto.unidad ?? item.unidad, producto: fila?.producto.nombre ?? item.producto,
      contraparte: item.contraparte, monto: item.monto, fiado: item.fiado, stock: fila?.stock ?? 0, aviso: fila?.bajo ?? false,
      nuevo: nuevos.has(normalizar(item.producto)),
    };
  });
  if (moduloActivo(espacio.plan, espacio.modulos, "automatizaciones")) await automatizaciones.alRegistrar(espacio.id, lineas.map((l): EventoRegistro => ({ evento: l.tipo === "salida" ? "venta" : "entrada", producto: l.producto, cantidad: l.cantidad, unidad: l.unidad, contraparte: l.contraparte, monto: l.monto })));
  const limite = espacio.estado === "activo" ? null : espacio.limite_movimientos;
  const texto = formatearRegistro(lineas, usados + aplicar.length, limite, items.length - candidatos.length) + (etiquetas.length ? `\n${etiquetas.join("\n")}` : "");
  return rechazados.length ? `${texto}\nNo agregué ${rechazados.slice(0, 5).join(", ")}: tu plan permite hasta ${MAX_PRODUCTOS} productos.` : texto;
}

async function registrarPago(entrada: Record<string, unknown>, miembro: Miembro, espacio: Espacio): Promise<string> {
  const contraparte = typeof entrada.contraparte === "string" ? entrada.contraparte.trim().slice(0, 80) : "";
  const monto = typeof entrada.monto === "number" && Number.isFinite(entrada.monto) && entrada.monto > 0 && entrada.monto <= 1e9 ? Math.round(entrada.monto * 100) / 100 : null;
  if (!contraparte || monto == null) return "¿Quién pagó y cuánto? Por ejemplo: «Don Juan pagó $200».";
  const { estado, bloqueado } = await permitirEscritura(espacio, true);
  if (bloqueado) return textoBloqueo(estado.motivo ?? "vencida", espacio.limite_movimientos, enlacePagoManual(), !!espacio.activado_at);
  await store.insertarPago(espacio.id, contraparte, monto, miembro.numero);
  if (moduloActivo(espacio.plan, espacio.modulos, "automatizaciones")) await automatizaciones.alRegistrar(espacio.id, [{ evento: "pago", contraparte, monto }]);
  const [movs, pagos] = await Promise.all([store.listarMovimientos(espacio.id), store.listarPagos(espacio.id)]);
  const saldo = calcularSaldos(movs, pagos).find((s) => normalizar(s.contraparte) === normalizar(contraparte));
  const dinero = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  return `💵 Pago de ${contraparte}: ${dinero.format(monto)}.\n${saldo ? `Todavía debe ${dinero.format(saldo.saldo)}.` : "No le queda deuda registrada."}`;
}



/** Excel o CSV por WhatsApp: dueño o encargado; se descarga en memoria, se importa y se responde el resumen. */
async function importarDocumento(espacio: Espacio, miembro: Miembro, numero: string, doc: Documento, responder: (t: string) => Promise<unknown>) {
  if (!puede(miembro.rol, "importar")) { await responder("Solo el dueño o el encargado pueden cargar archivos. Pídeselo a ellos o escríbeme los datos."); return; }
  const formato = formatoArchivo(doc.nombre, doc.mime);
  if (!formato) { await responder("Por ahora solo leo Excel (.xlsx) o CSV. Si es otro archivo, escríbeme lo que quieres registrar."); return; }
  if (espacio.estado === "vencido") { await responder("Tu asistente ya no está activo, así que no puedo cargar el archivo."); return; }
  const archivo = await descargarMedia(doc.id, MAX_BYTES_IMPORT);
  if (!archivo) { await responder("No pude descargar el archivo (máximo 2 MB). ¿Me lo mandas de nuevo?"); return; }
  try {
    const hojas = await leerArchivo(new Uint8Array(archivo.bytes), formato);
    const r = await importar(espacio, analizar(hojas, tiposPermitidos(espacio)), { origen: "whatsapp", numero });
    await responder(`${textoResumen(r)}\n${r.tipo === "contactos" ? "" : "Si algo salió mal, escribe DESHACER IMPORTACIÓN.\n"}Míralo en tu tablero: ${enlaceTablero(espacio.token)}`);
  } catch (err) {
    if (err instanceof ErrorImport) { await responder(`${err.mensaje}\nTambién puedes descargar una plantilla en tu tablero, en Ajustes.`); return; }
    console.error("[asistente/importar]", err instanceof Error ? err.message : "error");
    await responder("No pude cargar el archivo. Intenta de nuevo en un momento.");
  }
}

const dineroMx = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);

/** Pedidos por WhatsApp (módulo «caja»). Mismas reglas que la caja del tablero. */
async function herramientaPedidos(nombre: string, entrada: Record<string, unknown>, miembro: Miembro, espacio: Espacio): Promise<string> {
  if (!moduloActivo(espacio.plan, espacio.modulos, "caja")) return "La caja y los pedidos están apagados. Enciéndelos en Ajustes del tablero.";
  if (nombre === "apartar_pedido") {
    const productos = Array.isArray(entrada.productos) ? entrada.productos as Array<Record<string, unknown>> : [];
    const lineas = productos.map((x) => {
      const cantidad = typeof x.cantidad === "number" ? x.cantidad : NaN;
      const monto = typeof x.monto === "number" && x.monto >= 0 ? x.monto : null;
      return { nombre: x.producto, unidad: x.unidad, cantidad, precio: monto != null && cantidad > 0 ? Math.round((monto / cantidad) * 100) / 100 : null };
    });
    const v = validarPedido({ cliente: entrada.cliente, lineas, anticipo: entrada.anticipo, entregaPara: entrada.para, nota: entrada.nota });
    if (!v.ok) return MENSAJES_PEDIDO[v.codigo] ?? MENSAJES_CAJA[v.codigo] ?? "¿Para quién es y qué se lleva?";
    const r = await crearPedido(espacio, miembro.numero, v.pedido, "whatsapp");
    if (!r.ok) return MENSAJES_PEDIDO[r.codigo] ?? MENSAJES_CAJA[r.codigo] ?? "No pude apartarlo. Intenta de nuevo.";
    const p = r.pedido;
    return [`📦 Apartado para ${p.cliente}: ${resumenLineas(p.lineas)}.`,
      p.total > 0 ? `Total ${dineroMx(p.total)}${p.anticipo > 0 ? `, dejó ${dineroMx(p.anticipo)}, resta ${dineroMx(restaPedido(p))}` : ""}.` : null,
      p.entrega_para ? `Para el ${p.entrega_para.split("-").reverse().join("/")}.` : null,
      "Cuando lo entregues dime «entregué el de " + p.cliente + "»."].filter(Boolean).join("\n");
  }
  const abiertos = ordenarPedidos((await listarPedidos(espacio.id)).filter((p) => p.estado === "apartado" || p.estado === "listo"));
  if (nombre === "consultar_pedidos") {
    const filtro = typeof entrada.cliente === "string" ? entrada.cliente.trim() : "";
    const q = normalizar(filtro);
    return formatearPedidos(filtro ? abiertos.filter((p) => normalizar(p.cliente).includes(q)) : abiertos, filtro || undefined);
  }
  const cual = typeof entrada.cual === "string" ? entrada.cual : typeof entrada.cual === "number" ? String(entrada.cual) : "";
  const estado = entrada.estado === "listo" || entrada.estado === "entregado" || entrada.estado === "cancelado" ? entrada.estado : null;
  if (!estado) return "¿Lo marco como listo, entregado o cancelado?";
  const p = elegirPedido(abiertos, cual);
  if (p === "varios") return `Hay varios pedidos que coinciden con «${cual}». Dime el número:\n\n${formatearPedidos(abiertos)}`;
  if (!p) return abiertos.length ? `No encontré ese pedido.\n\n${formatearPedidos(abiertos)}` : "No tienes pedidos abiertos.";
  const r = await cambiarPedido(espacio, p.id, estado, miembro.numero, miembro.rol, { pagoResto: entrada.pago_resto !== false, formaPago: "efectivo" });
  if (!r.ok) return MENSAJES_PEDIDO[r.codigo] ?? MENSAJES_CAJA[r.codigo] ?? "No pude cambiarlo. Intenta de nuevo.";
  if (estado === "entregado") {
    const debe = r.debeAhora ?? 0;
    return `✅ Entregado el pedido de ${p.cliente}. Ya quedó como venta${p.total > 0 ? ` (${dineroMx(p.total)})` : ""}.${debe > 0 ? `\nTodavía debe ${dineroMx(debe)}.` : ""}`;
  }
  return estado === "cancelado" ? `Cancelé el pedido de ${p.cliente}.${p.anticipo > 0 ? ` Quité su anticipo de ${dineroMx(p.anticipo)} (se da por devuelto).` : ""}` : `Listo: el pedido de ${p.cliente} quedó como «${NOMBRE_ESTADO.listo}».`;
}
