import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { leerTodo } from "@/lib/supabase/paginar";
import { getAnthropic } from "@/lib/anthropic/client";
import { registrarConsumo, usoAnthropic } from "@/lib/consumo/log";
import { estimarCostoUsd } from "@/lib/consumo/precios";
import { avisarAdmin } from "@/lib/whatsapp/avisos-admin";
import { inverso, validarCambio, type Cambio, type CambioListo, type EsquemaNegocio, type TipoCampo } from "./esquema";
import { cambiarModulo, type ModuloId } from "./modulos";
import { ESQUEMA_DISENO, MODELO_DISENO, PROPUESTA_VIGENCIA_MS, SYSTEM_DISENO, aCambio, describirEsquema } from "./administrador";
import type { Plan } from "./core";

/**
 * Datos de la personalización (§5b): carga el esquema del negocio, registra propuestas, las aplica
 * tras la confirmación del dueño y las deshace. Siempre filtrado por espacio_id. Errores solo con código.
 */

function db() {
  const client = createServiceClient();
  if (!client) throw new Error("asistente_sin_base");
  return client;
}

export async function cargarEsquema(espacioId: string): Promise<EsquemaNegocio> {
  const [o, c] = await Promise.all([
    db().from("asistente_objetos").select("clave,nombre,archivado_at").eq("espacio_id", espacioId),
    db().from("asistente_campos").select("objeto,clave,nombre,tipo,opciones,archivado_at").eq("espacio_id", espacioId),
  ]);
  if (o.error || c.error) throw new Error("asistente_esquema_lectura");
  return {
    objetos: (o.data ?? []).map((x) => ({ clave: x.clave, nombre: x.nombre, archivado: !!x.archivado_at })),
    campos: (c.data ?? []).map((x) => ({ objeto: x.objeto, clave: x.clave, nombre: x.nombre, tipo: x.tipo as TipoCampo, opciones: Array.isArray(x.opciones) ? x.opciones : [], archivado: !!x.archivado_at })),
  };
}

/**
 * Valida y guarda la propuesta (estado «propuesto»). Devuelve el id y el texto que se le muestra
 * al dueño para confirmar. Nada se aplica sin su «sí».
 */
export async function proponerCambio(espacioId: string, numero: string, cambio: Cambio): Promise<{ ok: true; id: string; resumen: string } | { ok: false; mensaje: string }> {
  const r = validarCambio(await cargarEsquema(espacioId), cambio);
  if (!r.ok) return { ok: false, mensaje: r.mensaje };
  const res = await db().from("asistente_cambios")
    .insert({ espacio_id: espacioId, solicitado_por: numero, tipo: r.cambio.tipo, detalle: { cambio: r.cambio, resumen: r.resumen } })
    .select("id").single();
  if (res.error || !res.data) throw new Error("asistente_cambio_escritura");
  return { ok: true, id: res.data.id, resumen: r.resumen };
}

async function ejecutar(espacioId: string, c: CambioListo): Promise<void> {
  const ahora = new Date().toISOString();
  let res: { error: unknown };
  switch (c.tipo) {
    case "crear_campo":
      res = await db().from("asistente_campos").insert({ espacio_id: espacioId, ...c.campo });
      break;
    case "crear_objeto": {
      res = await db().from("asistente_objetos").insert({ espacio_id: espacioId, ...c.objeto });
      if (!res.error && c.campos.length) {
        res = await db().from("asistente_campos").insert(c.campos.map((f) => ({ espacio_id: espacioId, ...f })));
        // Sin campos no queda una tabla a medias: se quita la recién creada.
        if (res.error) await db().from("asistente_objetos").delete().eq("espacio_id", espacioId).eq("clave", c.objeto.clave);
      }
      break;
    }
    case "renombrar_campo":
      res = await db().from("asistente_campos").update({ nombre: c.nombre }).eq("espacio_id", espacioId).eq("objeto", c.objeto).eq("clave", c.clave);
      break;
    case "archivar_campo":
    case "restaurar_campo":
      res = await db().from("asistente_campos").update({ archivado_at: c.tipo === "archivar_campo" ? ahora : null }).eq("espacio_id", espacioId).eq("objeto", c.objeto).eq("clave", c.clave);
      break;
    case "archivar_objeto":
    case "restaurar_objeto":
      res = await db().from("asistente_objetos").update({ archivado_at: c.tipo === "archivar_objeto" ? ahora : null }).eq("espacio_id", espacioId).eq("clave", c.clave);
      break;
  }
  if (res.error) throw new Error("asistente_cambio_aplicar");
}

interface FilaCambio { id: string; estado: string; detalle: { cambio: CambioListo; resumen: string } }

async function leerCambio(espacioId: string, id: string): Promise<FilaCambio | null> {
  const { data, error } = await db().from("asistente_cambios").select("id,estado,detalle").eq("espacio_id", espacioId).eq("id", id).maybeSingle();
  if (error) throw new Error("asistente_cambio_lectura");
  return (data as FilaCambio | null) ?? null;
}

/**
 * El dueño dijo «sí»: se aplica. Si el esquema cambió entretanto (p. ej. el mismo campo ya se creó),
 * la base lo rechaza por las llaves únicas y la propuesta queda rechazada sin aplicar nada a medias.
 */
export async function aplicarCambio(espacioId: string, id: string): Promise<{ ok: boolean; mensaje: string }> {
  const fila = await leerCambio(espacioId, id);
  if (!fila || fila.estado !== "propuesto") return { ok: false, mensaje: "Ese cambio ya no está pendiente." };
  try {
    await ejecutar(espacioId, fila.detalle.cambio);
  } catch {
    await rechazarCambio(espacioId, id);
    return { ok: false, mensaje: "No se pudo aplicar: algo cambió mientras tanto. Pídemelo de nuevo." };
  }
  await db().from("asistente_cambios").update({ estado: "aplicado", aplicado_at: new Date().toISOString() }).eq("id", id).eq("espacio_id", espacioId);
  return { ok: true, mensaje: `Listo: ${fila.detalle.resumen}.` };
}

export async function rechazarCambio(espacioId: string, id: string): Promise<void> {
  await db().from("asistente_cambios").update({ estado: "rechazado" }).eq("id", id).eq("espacio_id", espacioId).eq("estado", "propuesto");
}

/** Deshace el último cambio aplicado del negocio (nada se borra: se archiva o se restaura). */
export async function deshacerUltimoCambio(espacioId: string): Promise<{ ok: boolean; mensaje: string }> {
  const { data, error } = await db().from("asistente_cambios").select("id,estado,detalle").eq("espacio_id", espacioId).eq("estado", "aplicado")
    .order("aplicado_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("asistente_cambio_lectura");
  const fila = data as FilaCambio | null;
  if (!fila) return { ok: false, mensaje: "No hay cambios para deshacer." };
  await ejecutar(espacioId, inverso(fila.detalle.cambio));
  await db().from("asistente_cambios").update({ estado: "deshecho", deshecho_at: new Date().toISOString() }).eq("id", fila.id).eq("espacio_id", espacioId);
  return { ok: true, mensaje: `Deshecho: ${fila.detalle.resumen}.` };
}

/** La propuesta que espera el «sí» de esta persona (la más reciente y vigente), o null. */
export async function propuestaPendiente(espacioId: string, numero: string): Promise<{ id: string; resumen: string } | null> {
  const desde = new Date(Date.now() - PROPUESTA_VIGENCIA_MS).toISOString();
  const { data, error } = await db().from("asistente_cambios").select("id,detalle").eq("espacio_id", espacioId).eq("solicitado_por", numero)
    .eq("estado", "propuesto").gte("created_at", desde).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw new Error("asistente_cambio_lectura");
  return data ? { id: data.id, resumen: (data.detalle as { resumen?: string })?.resumen ?? "" } : null;
}

/** Opus diseña el cambio a partir del pedido del dueño. El pedido va delimitado como dato. */
export async function disenarCambio(espacioId: string, esquema: EsquemaNegocio, pedido: string): Promise<ReturnType<typeof aCambio>> {
  const msg = await getAnthropic().messages.create({
    model: MODELO_DISENO,
    max_tokens: 2000,
    system: [{ type: "text", text: SYSTEM_DISENO }],
    messages: [{ role: "user", content: `${describirEsquema(esquema)}\n\n<pedido_del_dueno>\n${pedido.slice(0, 1500)}\n</pedido_del_dueno>` }],
    output_config: { format: { type: "json_schema", schema: ESQUEMA_DISENO } },
  });
  registrarConsumo({ provider: "anthropic", model: MODELO_DISENO, feature: "asistente_personalizar", cliente: espacioId, ...usoAnthropic(msg.usage) });
  if ((msg.stop_reason as string) === "refusal" || msg.stop_reason === "max_tokens") return null;
  const texto = msg.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
  try {
    return aCambio(JSON.parse(texto));
  } catch {
    return null;
  }
}

/** Gasto estimado de IA del espacio en el mes en curso, en MXN (tipo de cambio aproximado). */
export async function gastoMesMxn(espacioId: string, ahora = new Date()): Promise<number> {
  const inicio = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1)).toISOString();
  const { data, error } = await leerTodo<{ model: string | null; input_tokens: number | null; output_tokens: number | null; cache_read_tokens: number | null; cache_write_tokens: number | null }>((a, b) => db().from("ai_usage_log").select("model,input_tokens,output_tokens,cache_read_tokens,cache_write_tokens")
    .eq("cliente", espacioId).gte("ts", inicio).order("id").range(a, b));
  if (error) throw new Error("asistente_gasto_lectura");
  const usd = (data ?? []).reduce((s, r) => s + (estimarCostoUsd(r.model ?? "", {
    input: r.input_tokens ?? 0, output: r.output_tokens ?? 0, cacheRead: r.cache_read_tokens ?? 0, cacheWrite: r.cache_write_tokens ?? 0,
  }) ?? 0), 0);
  const tipoCambio = Number(process.env.ASISTENTE_USD_MXN) || 18;
  return usd * tipoCambio;
}

/** Llamadas al administrador IA (Opus) del espacio en los últimos 7 días. */
export async function personalizacionesSemana(espacioId: string, ahora = new Date()): Promise<number> {
  const { count, error } = await db().from("ai_usage_log").select("id", { count: "exact", head: true })
    .eq("cliente", espacioId).eq("feature", "asistente_personalizar").gte("ts", new Date(ahora.getTime() - 7 * 86_400_000).toISOString());
  if (error) throw new Error("asistente_gasto_lectura");
  return count ?? 0;
}

/** Mensajes con IA del espacio hoy (suma de todas sus personas). */
export async function mensajesHoyEspacio(espacioId: string, hoy: string): Promise<number> {
  const { data, error } = await db().from("asistente_miembros").select("llamadas_dia").eq("espacio_id", espacioId).eq("dia", hoy);
  if (error) throw new Error("asistente_miembros_lectura");
  return (data ?? []).reduce((s, r) => s + (r.llamadas_dia ?? 0), 0);
}

/**
 * Lo que el sistema no puede hacer solo pasa al equipo de Nasus como requerimiento y aviso por WhatsApp.
 * Así entra al funnel: de ahí puede salir una cotización.
 */
export async function solicitarDesarrollo(input: { numero: string; negocio: string; descripcion: string; tipo: "ajuste" | "nuevo_feature" | "problema" }): Promise<void> {
  const descripcion = input.descripcion.replace(/\s+/g, " ").trim().slice(0, 2000);
  const res = await db().from("whatsapp_requerimientos").insert({
    numero_contacto: input.numero, tipo: input.tipo, descripcion_original: descripcion, resumen: descripcion.slice(0, 300),
    prioridad: "media", estado: "abierto", source: "asistente_admin", razon_deteccion: "pedido_del_dueno",
    datos_adicionales: { negocio: input.negocio.slice(0, 120) },
  });
  if (res.error) throw new Error("asistente_requerimiento_escritura");
  const sitio = (process.env.NEXT_PUBLIC_SITE_URL || "https://nasus.mx").replace(/\/$/, "");
  await avisarAdmin(`🛠️ Pedido de desarrollo de ${input.negocio.slice(0, 80)} (Nasus Assistant):\n${descripcion.slice(0, 500)}`, {
    motivo: "Pedido de desarrollo", contacto: input.negocio.slice(0, 60), enlace: `${sitio}/admin`,
  });
}

/** Encender o apagar un módulo (solo los que incluye el plan). */
export async function guardarModulo(espacioId: string, plan: Plan, preferencias: unknown, id: ModuloId, encendido: boolean): Promise<void> {
  const nuevas = cambiarModulo(plan, preferencias, id, encendido);
  const res = await db().from("asistente_espacios").update({ modulos: nuevas }).eq("id", espacioId);
  if (res.error) throw new Error("asistente_modulos_escritura");
}
