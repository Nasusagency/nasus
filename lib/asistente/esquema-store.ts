import "server-only";

import { createServiceClient } from "@/lib/supabase/service";
import { inverso, validarCambio, type Cambio, type CambioListo, type EsquemaNegocio, type TipoCampo } from "./esquema";
import { cambiarModulo, type ModuloId } from "./modulos";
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

/** Encender o apagar un módulo (solo los que incluye el plan). */
export async function guardarModulo(espacioId: string, plan: Plan, preferencias: unknown, id: ModuloId, encendido: boolean): Promise<void> {
  const nuevas = cambiarModulo(plan, preferencias, id, encendido);
  const res = await db().from("asistente_espacios").update({ modulos: nuevas }).eq("id", espacioId);
  if (res.error) throw new Error("asistente_modulos_escritura");
}
