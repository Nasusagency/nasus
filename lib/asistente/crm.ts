import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { buildLookupCandidates } from "@/lib/whatsapp/qa-reset-candidates";
import { recordCrmActivity } from "@/lib/crm/service";
import { NOMBRE_PROVISIONAL } from "./core";

/**
 * Nasus Assistant dentro del CRM: cada registro es un lead de `whatsapp_leads` con su ciclo
 *   registrado (lifecycle lead) → prueba (trial) → cliente (client) | cancelado (former_client).
 * Nunca lanza ni bloquea al bot: si el CRM falla, el asistente sigue. Errores: solo códigos. Sin PII en consola.
 * Un cliente de la agencia (lifecycle client sin historial de asistente) conserva su lifecycle.
 */
export type CicloAsistente = "registrado" | "prueba" | "cliente" | "cancelado";
const LIFECYCLE = { registrado: "lead", prueba: "trial", cliente: "client", cancelado: "former_client" } as const;

export interface DatosLead {
  numero: string;
  ciclo: CicloAsistente;
  origen: "assistant_web" | "assistant_whatsapp";
  empresa?: string | null;
  sitioWeb?: string | null;
  atribucion?: Record<string, string> | null;
  espacioId?: string | null;
  plan?: string | null;
  /** Pro o Pro Max elegido: el equipo debe contactar (requiere humano, etapa qualified). */
  interes?: "pro" | "promax" | null;
  /** Dejó sus datos en /asistente para recibir su estudio: correo y lo que contó de su negocio. */
  correo?: string | null;
  simulacion?: { codigo: string; negocio: string; producto: string; precio: number | null; etapa: string | null; plan_sugerido: string | null; compran: number; de: number; informes?: boolean } | null;
}

/** Crea o actualiza el lead del número y registra el cambio de ciclo. Devuelve el id del lead o null. */
export async function sincronizarLead(d: DatosLead): Promise<string | null> {
  // El nombre provisional («Mi negocio») no es el nombre de la empresa: no se copia al CRM.
  if (d.empresa === NOMBRE_PROVISIONAL) d = { ...d, empresa: null };
  try {
    const db = createServiceClient();
    if (!db) return null;
    const now = new Date().toISOString();
    const { data: ex } = await db.from("whatsapp_leads").select("id,lifecycle,nombre_empresa,resumen,datos_estructurados").in("numero", buildLookupCandidates(d.numero)).limit(1).maybeSingle();
    const prev = ((ex?.datos_estructurados as Record<string, unknown> | null) ?? {});
    const prevA = (prev.asistente as Record<string, unknown> | undefined) ?? {};
    const asistente = {
      ...prevA, estado: d.ciclo, [`${d.ciclo}_at`]: now,
      ...(d.espacioId ? { espacio_id: d.espacioId } : {}), ...(d.plan ? { plan: d.plan } : {}), ...(d.interes ? { plan_interes: d.interes } : {}),
      ...(d.sitioWeb ? { sitio_web: d.sitioWeb } : {}),
      ...(d.atribucion && !prevA.atribucion ? { atribucion: d.atribucion } : {}),
      ...(d.simulacion ? { simulacion: d.simulacion } : {}),
    };
    // El correo que ya tenía el contacto manda: un registro de la web nunca lo cambia.
    const correo = d.correo && !prev.email ? { email: d.correo } : {};
    const s = d.simulacion;
    const resumen = s ? `Probó su idea en /asistente: ${s.negocio} («${s.producto}»${s.precio === null ? "" : ` a $${s.precio}`}). ${s.compran} de ${s.de} personas simuladas ${s.informes ? "pedirían informes" : "lo comprarían"}.${s.plan_sugerido ? ` Plan sugerido: ${s.plan_sugerido}.` : ""}` : null;
    let id: string | null = ex?.id ?? null;
    if (ex) {
      const clienteAgencia = ex.lifecycle === "client" && !prevA.estado;
      const noBajar = d.ciclo === "registrado" && ex.lifecycle !== "lead";
      const cambios: Record<string, unknown> = { datos_estructurados: { ...prev, ...correo, asistente }, ultima_interaccion: now, updated_at: now };
      if (!clienteAgencia && !noBajar) cambios.lifecycle = LIFECYCLE[d.ciclo];
      if (!ex.resumen && resumen) cambios.resumen = resumen;
      if (!ex.nombre_empresa && d.empresa) cambios.nombre_empresa = d.empresa.slice(0, 120);
      if (d.interes) { cambios.stage = "qualified"; cambios.requiere_humano = true; cambios.razon_handoff = `Nasus Assistant ${d.interes === "pro" ? "Pro" : "Pro Max"}`; }
      if (d.ciclo === "cliente" && !clienteAgencia) { cambios.converted_at = now; cambios.converted_by = "system"; }
      const { error } = await db.from("whatsapp_leads").update(cambios).eq("id", ex.id);
      if (error) { console.error(`[asistente/crm] update code=${error.code}`); return null; }
    } else {
      const { data: nuevo, error } = await db.from("whatsapp_leads").insert({
        numero: d.numero, nombre_empresa: d.empresa?.slice(0, 120) ?? null, stage: "opportunity", lifecycle: LIFECYCLE[d.ciclo],
        origin_source: d.origen, resumen: resumen ?? "Se registró para probar Nasus Assistant.",
        ...(d.interes ? { stage: "qualified", requiere_humano: true, razon_handoff: `Nasus Assistant ${d.interes === "pro" ? "Pro" : "Pro Max"}` } : {}), datos_estructurados: { ...correo, asistente },
        ultima_interaccion: now, updated_at: now,
        ...(d.ciclo === "cliente" ? { converted_at: now, converted_by: "system" } : {}),
      }).select("id").single();
      if (error || !nuevo) { console.error(`[asistente/crm] insert code=${error?.code ?? "x"}`); return null; }
      id = nuevo.id;
    }
    if (id) await recordCrmActivity({
      contactId: id, eventType: `assistant_${d.ciclo}`, actor: "system", source: d.origen,
      metadata: { espacio_id: d.espacioId ?? null, plan: d.plan ?? null, utm_source: d.atribucion?.source ?? null, utm_campaign: d.atribucion?.campaign ?? null, canal: d.atribucion?.canal ?? null },
      idempotencyKey: `assistant:${id}:${d.ciclo}:${Math.floor(Date.now() / 60_000)}`,
    }, db);
    return id;
  } catch (err) {
    console.error("[asistente/crm]", err instanceof Error ? err.message : "error");
    return null;
  }
}

/** Cambia el ciclo del lead de un espacio existente y lleva la marca de cancelación (la usa el seguimiento). */
export async function sincronizarPorEspacio(espacioId: string, ciclo: CicloAsistente): Promise<void> {
  try {
    const db = createServiceClient();
    if (!db) return;
    const { data: e } = await db.from("asistente_espacios").select("nombre,plan,cancelado_at,registro_origen").eq("id", espacioId).maybeSingle();
    if (!e) return;
    const marca = ciclo === "cancelado" ? (e.cancelado_at ? {} : { cancelado_at: new Date().toISOString(), seguimiento_2d_at: null, seguimiento_15d_at: null }) : { cancelado_at: null };
    if (Object.keys(marca).length) await db.from("asistente_espacios").update(marca).eq("id", espacioId);
    const { data: dueno } = await db.from("asistente_miembros").select("numero").eq("espacio_id", espacioId).eq("rol", "dueno").maybeSingle();
    if (!dueno) return;
    await sincronizarLead({ numero: dueno.numero, ciclo, origen: e.registro_origen === "web" ? "assistant_web" : "assistant_whatsapp", empresa: e.nombre, espacioId, plan: e.plan });
  } catch (err) {
    console.error("[asistente/crm] espacio", err instanceof Error ? err.message : "error");
  }
}

/** ¿El contacto dio permiso vigente de novedades por WhatsApp? (la decisión más reciente entre las variantes del número) */
/** Id del lead de ese número (o null). */
export async function leadIdPorNumero(numero: string): Promise<string | null> {
  const db = createServiceClient();
  if (!db) return null;
  const { data } = await db.from("whatsapp_leads").select("id").in("numero", buildLookupCandidates(numero)).limit(1).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export async function permisoWhatsapp(numero: string): Promise<boolean> {
  try {
    const db = createServiceClient();
    if (!db) return false;
    const { data } = await db.from("crm_consents").select("status").eq("channel", "whatsapp").in("address", buildLookupCandidates(numero)).order("created_at", { ascending: false }).limit(1).maybeSingle();
    return data?.status === "granted";
  } catch { return false; }
}

/** Al ponerle nombre al negocio: lo copia al lead solo si aún no tenía empresa. Nunca lanza. */
export async function nombreEmpresaSiVacio(numero: string, empresa: string): Promise<void> {
  try {
    const db = createServiceClient();
    if (!db) return;
    await db.from("whatsapp_leads").update({ nombre_empresa: empresa.slice(0, 120) }).in("numero", buildLookupCandidates(numero)).is("nombre_empresa", null);
  } catch (err) {
    console.error("[asistente/crm] empresa", err instanceof Error ? err.message : "error");
  }
}

/** ¿El número ya es un lead de la agencia (no del asistente)? Falla cerrado: si no se puede leer, sí. */
export async function esLeadDeAgencia(numero: string): Promise<boolean> {
  try {
    const db = createServiceClient();
    if (!db) return true;
    const { data, error } = await db.from("whatsapp_leads").select("origin_source").in("numero", buildLookupCandidates(numero)).limit(5);
    if (error) return true;
    return ((data ?? []) as Array<{ origin_source: string | null }>).some((l) => !String(l.origin_source ?? "").startsWith("assistant_"));
  } catch {
    return true;
  }
}
