import "server-only";
import { createServiceClient } from "@/lib/supabase/service";
import { createManualLead } from "@/lib/crm/leads";
import { canonicalPhone } from "@/lib/crm/web-leads";
import { POR_PAGINA, limpiarProspecto, type Estatus, type Filtros, type ProspectoNuevo } from "./core";

/** Prospectos (migración 0105). Nunca escribe en consola datos de una empresa, solo códigos. */
function db() {
  const c = createServiceClient();
  if (!c) throw new Error("prospectos_sin_base");
  return c;
}
export interface Prospecto extends ProspectoNuevo { id: string; nota: string | null; lead_id: string | null }
const COLS = "id,correo,empresa,razon_social,tipo_correo,telefono,sitio_web,sector,giro,codigo_scian,empleados,estado,municipio,localidad,domicilio,puntaje,prioridad,estatus,contactado_at,fuente,campana,fuente_id,nota,lead_id";

export async function listarProspectos(f: Filtros): Promise<{ filas: Prospecto[]; total: number }> {
  let q = db().from("crm_prospectos").select(COLS, { count: "exact" });
  if (f.q) q = q.ilike("busqueda", `%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (f.sector) q = q.eq("sector", f.sector);
  if (f.estado) q = q.eq("estado", f.estado);
  if (f.estatus) q = q.eq("estatus", f.estatus);
  if (f.prioridad) q = q.eq("prioridad", f.prioridad);
  if (f.tel) q = q.not("telefono", "is", null);
  const desde = (f.pagina - 1) * POR_PAGINA;
  const { data, count, error } = await q.order("puntaje", { ascending: false, nullsFirst: false }).order("id").range(desde, desde + POR_PAGINA - 1);
  // Una página más allá del final no es una falla.
  if (error && error.code !== "PGRST103") throw new Error("prospectos_lectura");
  return { filas: (data ?? []) as Prospecto[], total: count ?? 0 };
}

export async function leerProspecto(id: string): Promise<Prospecto | null> {
  const { data, error } = await db().from("crm_prospectos").select(COLS).eq("id", id).maybeSingle();
  if (error) throw new Error("prospectos_lectura");
  return data as Prospecto | null;
}

/** La que sigue para llamar: mismo sector y estado, sin contactar y con teléfono, en el orden de la lista. */
export async function siguienteProspecto(p: Prospecto): Promise<string | null> {
  let q = db().from("crm_prospectos").select("id").eq("estatus", "nuevo").is("lead_id", null).not("telefono", "is", null);
  if (p.sector) q = q.eq("sector", p.sector);
  if (p.estado) q = q.eq("estado", p.estado);
  q = p.puntaje === null ? q.is("puntaje", null).gt("id", p.id) : q.or(`puntaje.lt.${p.puntaje},puntaje.is.null,and(puntaje.eq.${p.puntaje},id.gt.${p.id})`);
  const { data } = await q.order("puntaje", { ascending: false, nullsFirst: false }).order("id").limit(1).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/** La empresa de la que salió un lead, para su ficha. */
export async function prospectoDeLead(leadId: string): Promise<Prospecto | null> {
  try {
    const { data } = await db().from("crm_prospectos").select(COLS).eq("lead_id", leadId).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    return data as Prospecto | null;
  } catch { return null; }
}

export type Conteo = { campo: "sector" | "estado" | "estatus"; valor: string; n: number };
export async function conteosProspectos(): Promise<Conteo[]> {
  const { data, error } = await db().rpc("crm_prospectos_conteos");
  if (error) throw new Error("prospectos_conteos");
  return (data ?? []) as Conteo[];
}

/** Agrega los que faltan. Un correo que ya estaba no se toca: conserva su estatus, su nota y su lead. */
export async function importarProspectos(crudos: unknown[]): Promise<{ nuevos: number; repetidos: number; invalidos: number }> {
  const filas = crudos.map(limpiarProspecto).filter((x): x is ProspectoNuevo => !!x);
  if (!filas.length) return { nuevos: 0, repetidos: 0, invalidos: crudos.length };
  const { data, error } = await db().from("crm_prospectos").upsert(filas, { onConflict: "correo", ignoreDuplicates: true }).select("id");
  if (error) { console.error("[prospectos] importar", error.code); throw new Error("prospectos_importar"); }
  const nuevos = data?.length ?? 0;
  return { nuevos, repetidos: filas.length - nuevos, invalidos: crudos.length - filas.length };
}

export async function cambiarProspecto(id: string, c: { estatus?: Estatus; nota?: string | null }): Promise<boolean> {
  const { data: antes } = await db().from("crm_prospectos").select("contactado_at").eq("id", id).maybeSingle();
  if (!antes) return false;
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
  const primera = (c.estatus === "contactado" || c.estatus === "respondio") && !antes.contactado_at ? { contactado_at: hoy } : {};
  const { error } = await db().from("crm_prospectos").update({ ...c, ...primera, updated_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

/** Pasa el prospecto al CRM. Si el número ya era de un lead, solo los liga. */
export async function pasarALead(id: string, telefono: string | null, actorUserId: string): Promise<{ ok: true; leadId: string } | { ok: false; error: "no_existe" | "telefono" | "base" }> {
  const { data } = await db().from("crm_prospectos").select(COLS).eq("id", id).maybeSingle();
  const p = data as Prospecto | null;
  if (!p) return { ok: false, error: "no_existe" };
  if (p.lead_id) return { ok: true, leadId: p.lead_id };
  const numero = canonicalPhone(telefono || p.telefono || "");
  if (!numero) return { ok: false, error: "telefono" };
  const r = await createManualLead({ numero, nombreEmpresa: p.empresa, actorUserId });
  let leadId: string;
  if (r.ok) {
    leadId = r.lead.id;
    const { error } = await db().from("whatsapp_leads").update({
      origin_source: "prospeccion", sector: p.sector,
      resumen: [p.giro, [p.municipio, p.estado].filter(Boolean).join(", "), p.empleados && `${p.empleados} empleados`, p.nota].filter(Boolean).join(". "),
      datos_estructurados: { email: p.correo, sitio_web: p.sitio_web, prospecto: { id: p.id, fuente: p.fuente, campana: p.campana } },
    }).eq("id", leadId);
    if (error) console.error("[prospectos] lead", error.code);
  } else if ("existingId" in r && r.existingId) leadId = r.existingId;
  else return { ok: false, error: r.error === "invalid_phone" ? "telefono" : "base" };
  const { error } = await db().from("crm_prospectos").update({ lead_id: leadId, updated_at: new Date().toISOString() }).eq("id", id);
  return error ? { ok: false, error: "base" } : { ok: true, leadId };
}
